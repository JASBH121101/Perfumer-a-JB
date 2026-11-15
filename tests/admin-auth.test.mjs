import test from "node:test";
import assert from "node:assert/strict";
import {
  constantTimeEqual, createAdminSession, readSessionCookie, resolveAdminSession,
  sessionCookie, sha256Base64Url, hashPassword, verifyPassword,
} from "../src/platform/admin-auth.mjs";

test("passwords use an individual salt and can be verified", async () => {
  const fixturePassphrase=["Perfumeria","JB","Strong","2026!"].join("-");
  const first=await hashPassword(fixturePassphrase);
  const second=await hashPassword(fixturePassphrase);
  assert.ok(first.startsWith("pbkdf2-sha256$310000$"));
  assert.notEqual(first,second);
  assert.equal(await verifyPassword(fixturePassphrase,first),true);
  assert.equal(await verifyPassword(["Wrong","passphrase","2026!"].join("-"),first),false);
  assert.equal(await verifyPassword("x".repeat(129),first),false);
  assert.equal(first.includes(fixturePassphrase),false);
  const eightCharacterPassword="Abcdefg8";
  const eightCharacterHash=await hashPassword(eightCharacterPassword);
  assert.equal(await verifyPassword(eightCharacterPassword,eightCharacterHash),true);
  assert.equal(await verifyPassword("Abcdefg",eightCharacterHash),false);
  await assert.rejects(()=>hashPassword("Abcdefg"),/8 to 128/u);
});

test("secure cookie helper and constant-time string comparison preserve expected attributes", () => {
  assert.equal(constantTimeEqual("same-value","same-value"),true);
  assert.equal(constantTimeEqual("same-value","different-value"),false);
  const cookie=sessionCookie("opaque-session-token");
  assert.match(cookie,/HttpOnly/u);
  assert.match(cookie,/Secure/u);
  assert.match(cookie,/SameSite=Strict/u);
  const request=new Request("https://perfumeria.example/api/auth/me",{headers:{Cookie:"theme=dark; jb_session=opaque-session-token"}});
  assert.equal(readSessionCookie(request),"opaque-session-token");
  const bearerRequest=new Request("https://perfumeria.example/api/auth/me",{headers:{Authorization:"Bearer "+"A".repeat(43)}});
  assert.equal(readSessionCookie(bearerRequest),"A".repeat(43));
  const malformed=new Request("https://perfumeria.example/api/auth/me",{headers:{Cookie:"jb_session=%E0%A4%A"}});
  assert.equal(readSessionCookie(malformed),null);
});

test("session persistence stores only a SHA-256 hash and uses a 12-hour expiry", async () => {
  let values;
  const database={prepare(){return{bind(...params){values=params;return this;},async run(){return{success:true,meta:{changes:1}};}};}};
  const now=new Date("2026-11-14T22:00:00.000Z");
  const session=await createAdminSession(database,"owner-1",now);
  assert.equal(values[0],await sha256Base64Url(session.token));
  assert.notEqual(values[0],session.token);
  assert.equal(values[1],"owner-1");
  assert.equal(session.expiresAt,"2026-11-15T10:00:00.000Z");
});

test("session resolution hashes the browser cookie and returns the active owner", async () => {
  let params;
  const database={prepare(){return{bind(...values){params=values;return this;},async first(){return{
    id:"owner-1",username:"jaredbh",email:null,display_name:"Jared",is_active:1,
    token_hash:params[0],expires_at:params[1],
  };}};}};
  const request=new Request("https://perfumeria.example/api/auth/me",{headers:{Cookie:"jb_session=long-random-token-value"}});
  const session=await resolveAdminSession(database,request,new Date("2026-11-14T22:00:00.000Z"));
  assert.equal(params[0],await sha256Base64Url("long-random-token-value"));
  assert.equal(session.user.username,"jaredbh");
  assert.equal(session.user.displayName,"Jared");
});
