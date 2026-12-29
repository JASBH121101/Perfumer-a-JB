import test from "node:test";
import assert from "node:assert/strict";
import worker, { handleRequest } from "../src/worker/index.mjs";
import { hashPassword } from "../src/platform/admin-auth.mjs";

const TEST_AUTH_PEPPER = "test-only-pepper-for-jb-perfumeria-2026-strong";
const authEnv = database => ({ DB: database, AUTH_PEPPER: TEST_AUTH_PEPPER });

class FakeDatabase {
  constructor({user=null}={}) { this.user=user; this.sessions=[]; this.failures=[]; this.statements=[]; }
  prepare(sql) {
    const database=this;
    let values=[];
    return {
      sql,
      get values(){return values;},
      bind(...args){values=args;return this;},
      async first(){
        if(sql.includes("COUNT(*) AS owner_count")) return {owner_count:database.user?.is_owner?1:0};
        if(sql.includes("FROM auth_login_attempts")) return database.failures.find(row=>row.username===values[0])??null;
        if(sql.includes("FROM auth_sessions")) {
          const session=database.sessions.find(row=>row.token_hash===values[0]);
          if(!session || (session.expires_at!==null && session.expires_at<=values[1])) return null;
          return {id:database.user?.id,username:database.user?.username,email:database.user?.email??null,
            display_name:database.user?.display_name,is_active:database.user?.is_active,
            token_hash:session.token_hash,expires_at:session.expires_at};
        }
        if(sql.includes("FROM admin_users")) return database.user?.username===values[0]?database.user:null;
        return null;
      },
      async run(){
        database.statements.push({sql,values});
        if(sql.includes("INSERT INTO admin_users")){
          if(database.user?.is_owner) return {success:true,meta:{changes:0}};
          database.user={id:values[0],username:values[1],email:values[2],display_name:values[3],password_hash:values[4],is_owner:1,is_active:1};
          return {success:true,meta:{changes:1}};
        }
        if(sql.includes("INSERT INTO auth_sessions")){
          database.sessions.push({token_hash:values[0],user_id:values[1],expires_at:values[2]});
          return {success:true,meta:{changes:1}};
        }
        if(sql.includes("UPDATE auth_sessions")){
          const session=database.sessions.find(row=>row.token_hash===values[2]);
          if(session) session.expires_at=values[0];
          return {success:true,meta:{changes:session?1:0}};
        }
        if(sql.includes("DELETE FROM auth_sessions")){
          const before=database.sessions.length;
          database.sessions=database.sessions.filter(row=>row.token_hash!==values[0]);
          return {success:true,meta:{changes:before-database.sessions.length}};
        }
        if(sql.includes("DELETE FROM auth_login_attempts")){
          database.failures=database.failures.filter(row=>row.username!==values[0]);
          return {success:true,meta:{changes:1}};
        }
        if(sql.includes("INSERT INTO auth_login_attempts")){
          database.failures=database.failures.filter(row=>row.username!==values[0]);
          database.failures.push({username:values[0],failed_attempts:values[1],locked_until:values[2]});
          return {success:true,meta:{changes:1}};
        }
        return {success:true,meta:{changes:1}};
      },
    };
  }
}
const origin="https://perfumeria.example";
const post=(path,body,requestOrigin=origin)=>new Request(origin+path,{
  method:"POST",
  headers:{Origin:requestOrigin,"Content-Type":"application/json"},
  body:JSON.stringify(body),
});

const TEST_RATE_LIMIT_SECRET = "perfumeria-jb-test-rate-limit-secret-32-bytes";
const TEST_INPUT = ["invalid", "login", "fixture"].join("-");
const rateLimitEnv = (database, binding, secret = TEST_RATE_LIMIT_SECRET) => ({
  ...authEnv(database),
  AUTH_RATE_LIMIT: binding,
  JB_RATE_LIMIT_IDENTITY_SECRET: secret,
  JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
});
const cloudflarePost = (path, body, clientIp, extraHeaders = {}) => new Request(origin + path, {
  method: "POST",
  headers: {
    Origin: origin,
    "Content-Type": "application/json",
    ...(clientIp ? { "CF-Connecting-IP": clientIp } : {}),
    ...extraHeaders,
  },
  body: JSON.stringify(body),
});
function rateLimitBinding(result = { success: true }) {
  const keys = [];
  return {
    keys,
    async limit({ key }) {
      keys.push(key);
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

test("missing Neon connection returns a clear 503",async()=>{
  const response=await worker.fetch(new Request(origin+"/api/health"),{});
  assert.equal(response.status,503);
  assert.equal((await response.json()).error,"database_unavailable");
});

test("public Push endpoint exposes only public readiness information", async () => {
  const response = await handleRequest(new Request(origin + "/api/push/public-key"), {});
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.success, true);
  assert.equal(payload.enabled, false);
  assert.equal(payload.publicKey, null);
  assert.equal(Object.hasOwn(payload, "privateKey"), false);
  assert.equal(Object.hasOwn(payload, "privateKey"), false);
  assert.equal(Object.hasOwn(payload, "vapidSecret"), false);
});

test("unknown API routes return JSON 404",async()=>{
  const response=await worker.fetch(new Request(origin+"/api/not-a-route"),{});
  assert.equal(response.status,404);
  assert.equal((await response.json()).error,"api_route_not_found");
});

test("setup status reports first-run registration",async()=>{
  const response=await worker.fetch(new Request(origin+"/api/auth/setup-status"),{DB:new FakeDatabase()});
  assert.equal(response.status,200);
  assert.equal((await response.json()).setupRequired,true);
});

test("first-run owner registration enforces same-origin and creates a session",async()=>{
  const database=new FakeDatabase();
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const response=await worker.fetch(post("/api/auth/setup",{
    displayName:"Jared",username:"JaredBH",password:fixturePassphrase,passwordConfirmation:fixturePassphrase
  }),authEnv(database));
  assert.equal(response.status,201);
  assert.match(response.headers.get("Set-Cookie"),/HttpOnly; Secure; SameSite=Strict/u);
  assert.equal(database.user.username,"jaredbh");
  assert.equal(database.user.is_owner,1);
  assert.notEqual(database.user.password_hash,fixturePassphrase);
  assert.equal(database.sessions.length,1);
  const payload=await response.json();
  assert.equal(payload.owner.username,"jaredbh");
  assert.match(payload.sessionToken,/^[A-Za-z0-9_-]{43}$/u);
});

test("first-run owner registration accepts eight characters and rejects seven",async()=>{
  const acceptedPassword="Abcdefg8";
  const acceptedDatabase=new FakeDatabase();
  const accepted=await worker.fetch(post("/api/auth/setup",{
    displayName:"Jared",username:"JaredBH",password:acceptedPassword,passwordConfirmation:acceptedPassword
  }),authEnv(acceptedDatabase));
  assert.equal(accepted.status,201);

  const rejectedPassword="Abcdefg";
  const rejected=await worker.fetch(post("/api/auth/setup",{
    displayName:"Jared",username:"JaredBH",password:rejectedPassword,passwordConfirmation:rejectedPassword
  }),authEnv(new FakeDatabase()));
  assert.equal(rejected.status,400);
  assert.equal((await rejected.json()).error,"weak_password");
});

test("first-run registration rejects foreign origin and refuses a second owner",async()=>{
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const empty=new FakeDatabase();
  const foreign=await worker.fetch(post("/api/auth/setup",{
    displayName:"Jared",username:"JaredBH",password:fixturePassphrase,passwordConfirmation:fixturePassphrase
  },"https://attacker.example"),authEnv(empty));
  assert.equal(foreign.status,403);
  const initialized=new FakeDatabase({user:{id:"owner-1",username:"jaredbh",display_name:"Jared",is_owner:1,is_active:1}});
  const duplicate=await worker.fetch(post("/api/auth/setup",{
    displayName:"Other",username:"other.owner",password:fixturePassphrase,passwordConfirmation:fixturePassphrase
  }),authEnv(initialized));
  assert.equal(duplicate.status,409);
});

test("username and ordinary password login create a secure browser session",async()=>{
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const database=new FakeDatabase({user:{
    id:"owner-1",username:"jaredbh",email:null,display_name:"Jared",
    password_hash:await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER),is_owner:1,is_active:1,
  }});
  const response=await worker.fetch(post("/api/auth/login",{username:"JaredBH",password:fixturePassphrase}),authEnv(database));
  assert.equal(response.status,200);
  assert.match(response.headers.get("Set-Cookie"),/HttpOnly; Secure; SameSite=Strict/u);
  assert.equal(database.sessions.length,1);
  assert.equal(database.sessions[0].user_id,"owner-1");
  assert.notEqual(database.sessions[0].token_hash,fixturePassphrase);
  assert.match(response.headers.get("Set-Cookie"),/Max-Age=600/u);
});

test("remember-me login persists the device token but still expires server-side after ten minutes",async()=>{
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const database=new FakeDatabase({user:{
    id:"owner-1",username:"jaredbh",email:null,display_name:"Jared",
    password_hash:await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER),is_owner:1,is_active:1,
  }});
  const now=new Date("2026-11-22T21:00:00.000Z");
  const response=await handleRequest(post("/api/auth/login",{username:"jaredbh",password:fixturePassphrase,rememberMe:true}),authEnv(database),{clock:()=>now});
  assert.equal(response.status,200);
  assert.match(response.headers.get("Set-Cookie"),/Max-Age=600/u);
  assert.equal(database.sessions.length,1);
  assert.equal(database.sessions[0].expires_at,"2026-11-22T21:10:00.000Z");
  const payload=await response.json();
  assert.equal(payload.rememberMe,true);
  assert.equal(typeof payload.sessionToken,"string");
});

test("Settings can enable and disable device persistence without removing idle expiry",async()=>{
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const database=new FakeDatabase({user:{
    id:"owner-1",username:"jaredbh",email:null,display_name:"Jared",
    password_hash:await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER),is_owner:1,is_active:1,
  }});
  const now=new Date("2026-11-22T21:00:00.000Z");
  const loginResponse=await handleRequest(post("/api/auth/login",{username:"jaredbh",password:fixturePassphrase}),authEnv(database),{clock:()=>now});
  const loginPayload=await loginResponse.json();
  const changePreference=rememberMe=>new Request(origin+"/api/auth/remember",{
    method:"POST",
    headers:{Origin:origin,"Content-Type":"application/json",Authorization:"Bearer "+loginPayload.sessionToken},
    body:JSON.stringify({rememberMe}),
  });
  const enabled=await handleRequest(changePreference(true),authEnv(database),{clock:()=>now});
  assert.equal(enabled.status,200);
  assert.equal(database.sessions[0].expires_at,"2026-11-22T21:10:00.000Z");
  assert.match(enabled.headers.get("Set-Cookie"),/Max-Age=600/u);
  const disabled=await handleRequest(changePreference(false),authEnv(database),{clock:()=>now});
  assert.equal(disabled.status,200);
  assert.equal(database.sessions[0].expires_at,"2026-11-22T21:10:00.000Z");
  assert.match(disabled.headers.get("Set-Cookie"),/Max-Age=600/u);
});

test("login rejects a non-boolean remember-me value",async()=>{
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const database=new FakeDatabase({user:{
    id:"owner-1",username:"jaredbh",email:null,display_name:"Jared",
    password_hash:await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER),is_owner:1,is_active:1,
  }});
  const response=await worker.fetch(post("/api/auth/login",{username:"jaredbh",password:fixturePassphrase,rememberMe:"true"}),authEnv(database));
  assert.equal(response.status,400);
  assert.equal((await response.json()).error,"invalid_remember_me");
  assert.equal(database.sessions.length,0);
});

test("wrong password is rejected and counted",async()=>{
  const database=new FakeDatabase({user:{
    id:"owner-1",username:"jaredbh",display_name:"Jared",
    password_hash:await hashPassword(["Perfumeria","JB","Strong","2026!"].join("-"), TEST_AUTH_PEPPER),is_owner:1,is_active:1,
  }});
  const response=await worker.fetch(post("/api/auth/login",{username:"jaredbh",password:["Wrong","passphrase","2026!"].join("-")}),authEnv(database));
  assert.equal(response.status,401);
  assert.equal((await response.json()).error,"invalid_credentials");
  assert.equal(database.sessions.length,0);
  assert.equal(database.failures[0].failed_attempts,1);
});

test("GitHub Pages origin CORS preflight is restricted to the allowlist",async()=>{
  const allowed="https://jasbh121101.github.io";
  const preflight=new Request(origin+"/api/auth/setup",{
    method:"OPTIONS",
    headers:{Origin:allowed,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"},
  });
  const response=await worker.fetch(preflight,{ALLOWED_ORIGINS:allowed});
  assert.equal(response.status,204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"),allowed);
  assert.match(response.headers.get("Access-Control-Allow-Headers"),/Authorization/u);
  assert.equal(response.headers.get("Access-Control-Allow-Credentials"),"true");
  const mediaPreflight=new Request(origin+"/media/products/00000000-0000-4000-8000-000000000000.webp",{
    method:"OPTIONS",
    headers:{Origin:allowed,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"},
  });
  const mediaResponse=await worker.fetch(mediaPreflight,{ALLOWED_ORIGINS:allowed});
  assert.equal(mediaResponse.status,204,"Public media paths must answer browser preflight requests");
  assert.equal(mediaResponse.headers.get("Access-Control-Allow-Origin"),allowed);
  assert.match(mediaResponse.headers.get("Access-Control-Allow-Headers"),/Authorization/u);
  const blocked=new Request(origin+"/api/auth/setup",{
    method:"OPTIONS",
    headers:{Origin:"https://attacker.example","Access-Control-Request-Method":"POST"},
  });
  const blockedResponse=await worker.fetch(blocked,{ALLOWED_ORIGINS:allowed});
  assert.equal(blockedResponse.status,403);

  const previewOrigin="https://f2556af6.perfumeria-jb.pages.dev";
  const previewPreflight=new Request(origin+"/api/admin/sales/orders/test/payments",{
    method:"OPTIONS",
    headers:{Origin:previewOrigin,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"},
  });
  const previewPreflightResponse=await worker.fetch(previewPreflight,{});
  assert.equal(previewPreflightResponse.status,204);
  assert.equal(previewPreflightResponse.headers.get("Access-Control-Allow-Origin"),previewOrigin);

  const previewLogin=new Request(origin+"/api/auth/login",{
    method:"POST",
    headers:{Origin:previewOrigin,"Content-Type":"application/json"},
    body:JSON.stringify({username:"missing-owner",password:TEST_INPUT}),
  });
  const previewLoginResponse=await worker.fetch(previewLogin,authEnv(new FakeDatabase()));
  assert.equal(previewLoginResponse.status,401,"A preview request must reach authentication, not fail the origin guard");
  assert.equal(previewLoginResponse.headers.get("Access-Control-Allow-Origin"),previewOrigin);

  for(const rejectedOrigin of [
    "https://perfumeria-jb.pages.dev.evil.example",
    "https://nested.f2556af6.perfumeria-jb.pages.dev",
    "http://f2556af6.perfumeria-jb.pages.dev",
    "https://-bad.perfumeria-jb.pages.dev",
  ]){
    const rejectedPreflight=new Request(origin+"/api/auth/setup",{
      method:"OPTIONS",
      headers:{Origin:rejectedOrigin,"Access-Control-Request-Method":"POST"},
    });
    const rejectedResponse=await worker.fetch(rejectedPreflight,{});
    assert.equal(rejectedResponse.status,403,rejectedOrigin+" must remain blocked");
  }
});

test("JB Security Guard blocks owner login when the per-IP Worker limit is exceeded", async () => {
  const database = new FakeDatabase();
  const binding = rateLimitBinding({ success: false });
  const ip = "203.0.113.25";
  const response = await worker.fetch(cloudflarePost(
    "/api/auth/login",
    { username: "jaredbh", password: TEST_INPUT },
    ip,
  ), rateLimitEnv(database, binding));

  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.equal((await response.json()).error, "rate_limit_exceeded");
  assert.equal(database.statements.length, 0, "rate limiting must happen before database access");
  assert.equal(binding.keys.length, 1);
  assert.match(binding.keys[0], /^[a-f0-9]{64}$/u);
  assert.equal(binding.keys[0].includes(ip), false, "the raw client IP must not be sent to the binding");
});

test("JB Security Guard derives its opaque key from CF-Connecting-IP, not X-Forwarded-For", async () => {
  const fixturePassphrase = ["Perfumeria", "JB", "Strong", "2026!"].join("-");
  const database = new FakeDatabase({ user: {
    id: "owner-1",
    username: "jaredbh",
    email: null,
    display_name: "Jared",
    password_hash: await hashPassword(fixturePassphrase, TEST_AUTH_PEPPER),
    is_owner: 1,
    is_active: 1,
  } });
  const binding = rateLimitBinding({ success: true });
  const env = rateLimitEnv(database, binding);
  const ip = "203.0.113.40";
  const first = await worker.fetch(cloudflarePost(
    "/api/auth/login",
    { username: "jaredbh", password: fixturePassphrase },
    ip,
    { "X-Forwarded-For": "198.51.100.10" },
  ), env);
  const second = await worker.fetch(cloudflarePost(
    "/api/auth/login",
    { username: "jaredbh", password: fixturePassphrase },
    ip,
    { "X-Forwarded-For": "198.51.100.99" },
  ), env);

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(binding.keys.length, 2);
  assert.equal(binding.keys[0], binding.keys[1], "untrusted forwarded headers must not change the counter identity");
  assert.equal(binding.keys[0].includes(ip), false);
  assert.equal(binding.keys[0].includes("198.51.100"), false);
});

test("JB Security Guard protects both owner setup and login with separate route scopes", async () => {
  const setupDatabase = new FakeDatabase();
  const password = ["Perfumeria", "JB", "Strong", "2026!"].join("-");
  const loginDatabase = new FakeDatabase({ user: {
    id: "owner-2",
    username: "jaredbh",
    email: null,
    display_name: "Jared",
    password_hash: await hashPassword(password, TEST_AUTH_PEPPER),
    is_owner: 1,
    is_active: 1,
  } });
  const binding = rateLimitBinding({ success: true });
  const ip = "203.0.113.41";
  const setup = await worker.fetch(cloudflarePost("/api/auth/setup", {
    displayName: "Jared",
    username: "JaredBH",
    password,
    passwordConfirmation: password,
  }, ip), rateLimitEnv(setupDatabase, binding));
  const login = await worker.fetch(cloudflarePost("/api/auth/login", {
    username: "JaredBH",
    password,
  }, ip), rateLimitEnv(loginDatabase, binding));

  assert.equal(setup.status, 201);
  assert.equal(login.status, 200);
  assert.equal(binding.keys.length, 2);
  assert.notEqual(binding.keys[0], binding.keys[1], "setup and login must use different rate-limit scopes");
});

test("JB Security Guard fails closed with a generic 503 when the Worker binding is unavailable", async () => {
  const database = new FakeDatabase();
  const binding = rateLimitBinding(new Error("private binding failure detail"));
  const response = await worker.fetch(cloudflarePost(
    "/api/auth/login",
    { username: "jaredbh", password: TEST_INPUT },
    "203.0.113.42",
  ), rateLimitEnv(database, binding));

  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Retry-After"), "5");
  assert.equal((await response.json()).error, "security_rate_limit_unavailable");
  assert.equal(database.statements.length, 0);
});

test("required JB Security Guard configuration fails closed when binding, secret or trusted IP is missing", async () => {
  const database = new FakeDatabase();
  const request = cloudflarePost("/api/auth/login", {
    username: "jaredbh", password: TEST_INPUT,
  }, "203.0.113.43");
  const required = { JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true" };

  const missingBinding = await worker.fetch(request.clone(), {
    ...authEnv(database),
    ...required,
  });
  assert.equal(missingBinding.status, 503);

  const missingSecret = await worker.fetch(request.clone(), {
    ...authEnv(database),
    AUTH_RATE_LIMIT: rateLimitBinding({ success: true }),
    ...required,
  });
  assert.equal(missingSecret.status, 503);

  const missingTrustedIp = await worker.fetch(cloudflarePost(
    "/api/auth/login",
    { username: "jaredbh", password: TEST_INPUT },
    null,
  ), rateLimitEnv(database, rateLimitBinding({ success: true })));
  assert.equal(missingTrustedIp.status, 503);
  assert.equal(database.statements.length, 0);
});


test("owner lockout triggers after six failed passwords and expires after exactly fifteen minutes", async () => {
  const validPassword = ["Perfumeria", "JB", "Strong", "2026!"].join("-");
  const database = new FakeDatabase({ user: {
    id: "owner-lockout",
    username: "jaredbh",
    email: null,
    display_name: "Jared",
    password_hash: await hashPassword(validPassword, TEST_AUTH_PEPPER),
    is_owner: 1,
    is_active: 1,
  } });
  const start = new Date("2026-11-16T13:00:00.000Z");
  const invalidRequest = () => post("/api/auth/login", {
    username: "JaredBH",
    password: ["Wrong", "password", "2026!"].join("-"),
  });
  const callAt = (request, time) => handleRequest(request, authEnv(database), {
    clock: () => time,
  });

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    await assert.rejects(
      () => callAt(invalidRequest(), start),
      error => error.status === 401 && error.code === "invalid_credentials",
      "failed credential attempt " + attempt,
    );
  }

  assert.equal(database.failures.length, 1);
  assert.equal(database.failures[0].failed_attempts, 6);
  const expectedExpiry = new Date(start.getTime() + 15 * 60_000).toISOString();
  assert.equal(database.failures[0].locked_until, expectedExpiry);

  const beforeExpiry = new Date(start.getTime() + 15 * 60_000 - 1);
  await assert.rejects(
    () => callAt(post("/api/auth/login", {
      username: "jaredbh",
      password: validPassword,
    }), beforeExpiry),
    error => error.status === 429 && error.code === "login_temporarily_locked",
  );
  assert.equal(database.sessions.length, 0);

  const atExpiry = new Date(expectedExpiry);
  const allowed = await callAt(post("/api/auth/login", {
    username: "jaredbh",
    password: validPassword,
  }), atExpiry);
  assert.equal(allowed.status, 200);
  assert.equal(database.failures.length, 0, "successful login clears the expired failure record");
  assert.equal(database.sessions.length, 1);
});

test("per-IP counters separate clients but remain isolated by route scope", async () => {
  const database = new FakeDatabase();
  const binding = rateLimitBinding({ success: true });
  const env = rateLimitEnv(database, binding);
  const request = (ip) => cloudflarePost(
    "/api/auth/login",
    { username: "missing-owner", password: TEST_INPUT },
    ip,
  );

  await worker.fetch(request("203.0.113.50"), env);
  await worker.fetch(request("203.0.113.50"), env);
  await worker.fetch(request("203.0.113.51"), env);

  assert.equal(binding.keys.length, 3);
  assert.equal(binding.keys[0], binding.keys[1], "same IP and route must reuse one opaque counter key");
  assert.notEqual(binding.keys[0], binding.keys[2], "different IPs must use different opaque counter keys");
  assert.equal(binding.keys.some(key => key.includes("203.0.113.")), false);
});


test("static CSS, JS and product image assets never consume the auth rate-limit binding", async () => {
  const binding = rateLimitBinding({ success: false });
  const requestedAssets = [];
  const env = {
    AUTH_RATE_LIMIT: binding,
    JB_RATE_LIMIT_IDENTITY_SECRET: TEST_RATE_LIMIT_SECRET,
    JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
    ASSETS: {
      async fetch(request) {
        requestedAssets.push(new URL(request.url).pathname);
        return new Response("static asset", {
          status: 200,
          headers: { "Content-Type": "text/plain" },
        });
      },
    },
  };
  const assetPaths = [
    "/assets/styles.css",
    "/assets/admin-v2.js",
    "/assets/perfume.jpg",
    "/assets/perfume.png",
    "/assets/perfume.webp",
    "/assets/perfume.avif",
  ];

  for (const path of assetPaths) {
    const response = await worker.fetch(new Request(origin + path), env);
    assert.equal(response.status, 200, path + " must be served normally");
    assert.equal(await response.text(), "static asset");
  }

  assert.deepEqual(requestedAssets, assetPaths);
  assert.equal(binding.keys.length, 0, "static files must not consume authentication counters");
});

test("R2 product image delivery never consumes the auth rate-limit binding", async () => {
  const binding = rateLimitBinding({ success: false });
  const requestedKeys = [];
  const env = {
    AUTH_RATE_LIMIT: binding,
    JB_RATE_LIMIT_IDENTITY_SECRET: TEST_RATE_LIMIT_SECRET,
    JB_SECURITY_GUARD_RATE_LIMIT_REQUIRED: "true",
    PHOTOS: {
      async get(key) {
        requestedKeys.push(key);
        return {
          body: new Uint8Array([0x52, 0x49, 0x46, 0x46]),
          httpEtag: '"image-etag"',
        };
      },
    },
  };

  const response = await worker.fetch(
    new Request(origin + "/media/products/perfume.webp"),
    env,
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("ETag"), '"image-etag"');
  assert.deepEqual(requestedKeys, ["products/perfume.webp"]);
  assert.equal(binding.keys.length, 0, "R2 image delivery must not consume authentication counters");
});


test("public order endpoint enforces same-origin before database access", async () => {
  const payload = {
    idempotencyKey: "jb-order-idempotency-001",
    currencyCode: "NIO",
    customer: { name: "Jared Blanco", phone: "+50588887777" },
    items: [{ productId: "product-1", quantity: 1 }],
  };
  const foreign = await worker.fetch(new Request(origin + "/api/public/orders", {
    method: "POST",
    headers: { Origin: "https://attacker.example", "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }), {});
  assert.equal(foreign.status, 403);
  assert.equal((await foreign.json()).error, "origin_rejected");

  const unavailable = await worker.fetch(new Request(origin + "/api/public/orders", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }), {});
  assert.equal(unavailable.status, 503);
  assert.equal((await unavailable.json()).error, "database_unavailable");
});

test("Meta webhook GET challenge requires the configured verify token", async () => {
  const token = ["meta", "verify", "token", "test"].join("-");
  const valid = await worker.fetch(new Request(origin + "/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=" + token + "&hub.challenge=challenge-123"), {
    META_VERIFY_TOKEN: token,
  });
  assert.equal(valid.status, 200);
  assert.equal(await valid.text(), "challenge-123");

  const rejected = await worker.fetch(new Request(origin + "/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=challenge-123"), {
    META_VERIFY_TOKEN: token,
  });
  assert.equal(rejected.status, 403);
});

test("Meta webhook POST rejects invalid signatures before touching the database", async () => {
  const response = await worker.fetch(new Request(origin + "/api/webhooks/meta", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Hub-Signature-256": "sha256=bad" },
    body: JSON.stringify({ object: "whatsapp_business_account", entry: [] }),
  }), {
    META_APP_SECRET: "test-meta-app-secret",
  });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error, "meta_webhook_signature_invalid");
});

test("Meta webhook endpoints fail closed when verification secrets are missing", async () => {
  const getResponse = await worker.fetch(new Request(origin + "/api/webhooks/meta?hub.mode=subscribe&hub.challenge=1"), {});
  assert.equal(getResponse.status, 503);
  const postResponse = await worker.fetch(new Request(origin + "/api/webhooks/meta", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }), {});
  assert.equal(postResponse.status, 503);
});

test("Worker exposes a scheduled handler for retryable Automation Admin alert delivery", () => {
  assert.equal(typeof worker.scheduled, "function");
});

 
test("public similar-fragrance lookup fails closed when the JBAE service binding is unavailable", async () => {
  await assert.rejects(
    () => handleRequest(post("/api/advisor/similar-fragrance", { query: "Stronger With You" }), {}),
    error => error.status === 503 && error.code === "jbae_fragrance_unavailable",
  );
});

test("public similar-fragrance lookup validates the requested fragrance before calling JBAE", async () => {
  await assert.rejects(
    () => handleRequest(post("/api/advisor/similar-fragrance", { query: "x" }), {
      JBAE_FRAGRANCE: { fetch: async () => { throw new Error("must not be called"); } },
    }),
    error => error.status === 400 && error.code === "invalid_fragrance_reference",
  );
});
