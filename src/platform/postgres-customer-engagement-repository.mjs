import { normalizePromotion } from "../domain/customer-engagement.mjs";
const rows=r=>Array.isArray(r?.results)?r.results:[];
const q=(db,sql,values=[])=>{const s=db.prepare(sql);return values.length?s.bind(...values):s;};
const date=v=>{const d=v instanceof Date?v:new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError("Fecha inválida");return d.toISOString();};
const arrayValue=v=>{if(Array.isArray(v))return v;if(typeof v!=="string"||!v.trim())return[];try{const x=JSON.parse(v);return Array.isArray(x)?x:[];}catch{throw new Error("Stored promotion scope JSON is invalid");}};
function mapPromotion(row){
 return {
  id:String(row.id),code:String(row.code),description:String(row.description??""),
  discountType:String(row.discount_type),
  discountBasisPoints:row.discount_basis_points==null?null:Number(row.discount_basis_points),
  discountAmountMinor:row.discount_amount_minor==null?null:Number(row.discount_amount_minor),
  currencyCode:row.currency_code==null?null:String(row.currency_code),
  minorUnit:row.minor_unit==null?2:Number(row.minor_unit),
  minimumSubtotalMinor:Number(row.minimum_subtotal_minor??0),
  startsAt:row.starts_at?date(row.starts_at):null,endsAt:row.ends_at?date(row.ends_at):null,
  usageLimit:row.usage_limit==null?null:Number(row.usage_limit),
  perCustomerLimit:row.per_customer_limit==null?null:Number(row.per_customer_limit),
  usageCount:Number(row.usage_count??0),productIds:arrayValue(row.product_ids),
  categoryIds:arrayValue(row.category_ids),isActive:row.is_active===true||row.is_active===1,
  createdAt:date(row.created_at),updatedAt:date(row.updated_at),
 };
}
export class PostgresCustomerEngagementRepository{
 constructor(db,{clock=()=>new Date()}={}){if(!db||typeof db.prepare!=="function"||typeof db.batch!=="function")throw new TypeError("A transactional database adapter is required");this.db=db;this.clock=clock;}
 async all(sql,v=[]){const r=await q(this.db,sql,v).all();if(r?.success===false)throw new Error("Customer engagement query failed");return rows(r);}
 async first(sql,v=[]){return(await q(this.db,sql,v).first())??null;}
 async run(sql,v=[]){const r=await q(this.db,sql,v).run();if(r?.success===false)throw new Error("Customer engagement write failed");return r;}
 async getAccountByEmail(email){const r=await this.first(`SELECT a.id,a.customer_id,a.email,a.password_hash,c.full_name,c.phone FROM customer_accounts a JOIN customers c ON c.id=a.customer_id WHERE lower(a.email)=lower(?) AND a.is_active=TRUE AND c.is_active=1 LIMIT 1`,[String(email).trim().toLowerCase()]);return r?{id:String(r.id),customerId:String(r.customer_id),email:String(r.email),passwordHash:String(r.password_hash),fullName:String(r.full_name),phone:String(r.phone??"")}:null;}
 async createAccount(a){const t=date(a.now??this.clock());await this.run("INSERT INTO customer_accounts(id,customer_id,email,password_hash,is_active,created_at,updated_at) VALUES(?,?,?,?,TRUE,?,?)",[a.id,a.customerId,String(a.email).toLowerCase(),a.passwordHash,t,t]);return this.getAccountByEmail(a.email);}
 async createSession(s){const t=date(s.now??this.clock());await this.run("INSERT INTO customer_sessions(token_hash,customer_id,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?)",[s.tokenHash,s.customerId,date(s.expiresAt),t,t]);}
 async resolveSession(tokenHash,now=this.clock()){const r=await this.first(`SELECT a.id,a.customer_id,a.email,c.full_name,c.phone,s.token_hash,s.expires_at FROM customer_sessions s JOIN customer_accounts a ON a.id=s.customer_id JOIN customers c ON c.id=a.customer_id WHERE s.token_hash=? AND s.expires_at>? AND a.is_active=TRUE AND c.is_active=1 LIMIT 1`,[tokenHash,date(now)]);if(!r)return null;await this.run("UPDATE customer_sessions SET last_seen_at=? WHERE token_hash=?",[date(now),tokenHash]);return{accountId:String(r.id),customerId:String(r.customer_id),email:String(r.email),fullName:String(r.full_name),phone:String(r.phone??""),tokenHash:String(r.token_hash),expiresAt:date(r.expires_at)};}
 async revokeSession(tokenHash){await this.run("DELETE FROM customer_sessions WHERE token_hash=?",[tokenHash]);}
 async listCustomerOrders(customerId,{limit=50}={}){
  const c=await this.first("SELECT phone,email FROM customers WHERE id=? AND is_active=1",[customerId]);if(!c)return[];
  const orders=await this.all("SELECT po.id,po.status,po.currency_code,po.subtotal_minor,po.discount_minor,po.promotion_code,po.total_minor,po.created_at,po.delivery_address FROM public_orders po WHERE ((?<>'' AND po.customer_phone=?) OR (?<>'' AND lower(po.customer_email)=lower(?))) ORDER BY po.created_at DESC LIMIT ?",[c.phone??"",c.phone??"",c.email??"",c.email??"",Math.max(1,Math.min(100,Number(limit)||50))]);
  if(!orders.length)return[];
  const ids=orders.map(x=>String(x.id)),marks=ids.map(()=>"?").join(",");
  const [items,payments,deliveries]=await Promise.all([
   this.all("SELECT order_id,product_name_snapshot,quantity,unit_price_minor,line_total_minor,currency_code FROM public_order_items WHERE order_id IN ("+marks+") ORDER BY created_at,id",ids),
   this.all("SELECT order_id,receipt_reference,amount_minor,currency_code,payment_method,external_reference,received_at,status,void_reason FROM public_order_payments WHERE order_id IN ("+marks+") ORDER BY received_at,id",ids),
   this.all("SELECT order_id,status,delivery_method,quoted_fee_minor FROM order_deliveries WHERE order_id IN ("+marks+")",ids),
  ]);
  const itemMap=new Map(),paymentMap=new Map(),deliveryMap=new Map();
  for(const row of items){const key=String(row.order_id);if(!itemMap.has(key))itemMap.set(key,[]);itemMap.get(key).push({name:String(row.product_name_snapshot),quantity:Number(row.quantity),unitPriceMinor:Number(row.unit_price_minor),lineTotalMinor:Number(row.line_total_minor),currencyCode:String(row.currency_code)});}
  for(const row of payments){const key=String(row.order_id);if(!paymentMap.has(key))paymentMap.set(key,[]);paymentMap.get(key).push({receiptReference:String(row.receipt_reference),amountMinor:Number(row.amount_minor),currencyCode:String(row.currency_code),paymentMethod:String(row.payment_method),externalReference:String(row.external_reference??""),receivedAt:date(row.received_at),status:String(row.status),voidReason:String(row.void_reason??"")});}
  for(const row of deliveries)deliveryMap.set(String(row.order_id),{status:String(row.status),method:String(row.delivery_method),feeMinor:Number(row.quoted_fee_minor??0)});
  return orders.map(x=>{
   const id=String(x.id),receiptList=paymentMap.get(id)??[],delivery=deliveryMap.get(id)??null;
   const subtotalMinor=Number(x.subtotal_minor??x.total_minor),discountMinor=Number(x.discount_minor??0),deliveryFeeMinor=Number(delivery?.feeMinor??0),totalDueMinor=Number(x.total_minor)+deliveryFeeMinor;
   const paidMinor=receiptList.filter(p=>p.status==="received").reduce((sum,p)=>sum+p.amountMinor,0);
   return{id,status:String(x.status),currencyCode:String(x.currency_code),subtotalMinor,discountMinor,promotionCode:x.promotion_code??null,deliveryFeeMinor,totalMinor:totalDueMinor,paidMinor,balanceMinor:Math.max(0,totalDueMinor-paidMinor),deliveryAddress:String(x.delivery_address??""),delivery,items:itemMap.get(id)??[],receipts:receiptList,createdAt:date(x.created_at)};
  });
 }
 async listFavorites(customerId){const r=await this.all(`SELECT f.product_id,f.created_at,p.name,p.slug,p.description,p.images_json FROM customer_favorites f JOIN products p ON p.id=f.product_id WHERE f.customer_id=? AND p.status='published' ORDER BY f.created_at DESC`,[customerId]);return r.map(x=>({productId:String(x.product_id),createdAt:date(x.created_at),name:String(x.name),slug:String(x.slug),description:String(x.description??""),images:(()=>{try{return JSON.parse(x.images_json??"[]");}catch{return[];}})()}));}
 async addFavorite(customerId,productId){const p=await this.first("SELECT id FROM products WHERE id=? AND status='published'",[productId]);if(!p)return null;await this.run("INSERT INTO customer_favorites(customer_id,product_id,created_at) VALUES(?,?,?) ON CONFLICT(customer_id,product_id) DO NOTHING",[customerId,productId,date(this.clock())]);return{customerId:String(customerId),productId:String(productId)};}
 async removeFavorite(customerId,productId){const r=await this.run("DELETE FROM customer_favorites WHERE customer_id=? AND product_id=?",[customerId,productId]);return Number(r?.meta?.changes??0)>0;}
 async listCustomerAddresses(customerId){
  const r=await this.all("SELECT id,label,department,municipality,neighborhood,residential,address_line,references_text,is_default,created_at,updated_at FROM customer_addresses WHERE customer_id=? ORDER BY is_default DESC,updated_at DESC",[customerId]);
  return r.map(x=>({id:String(x.id),label:String(x.label),department:String(x.department),municipality:String(x.municipality),neighborhood:String(x.neighborhood??""),residential:String(x.residential??""),addressLine:String(x.address_line),references:String(x.references_text??""),isDefault:Boolean(x.is_default),createdAt:date(x.created_at),updatedAt:date(x.updated_at)}));
 }
 async saveCustomerAddress(customerId,address){
  const id=String(address.id??globalThis.crypto.randomUUID()),now=date(this.clock());
  if(!address.id){const count=await this.first("SELECT COUNT(*) AS total FROM customer_addresses WHERE customer_id=?",[customerId]);if(Number(count?.total??0)>=10)throw new TypeError("Cada cuenta puede guardar hasta 10 direcciones.");}
  const statements=[];
  if(address.isDefault)statements.push(q(this.db,"UPDATE customer_addresses SET is_default=FALSE,updated_at=? WHERE customer_id=?",[now,customerId]));
  statements.push(q(this.db,"INSERT INTO customer_addresses(id,customer_id,label,department,municipality,neighborhood,residential,address_line,references_text,is_default,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET label=excluded.label,department=excluded.department,municipality=excluded.municipality,neighborhood=excluded.neighborhood,residential=excluded.residential,address_line=excluded.address_line,references_text=excluded.references_text,is_default=excluded.is_default,updated_at=excluded.updated_at WHERE customer_addresses.customer_id=excluded.customer_id RETURNING id",[id,customerId,address.label,address.department,address.municipality,address.neighborhood,address.residential,address.addressLine,address.references,address.isDefault,now,now]));
  const result=await this.db.batch(statements);
  const saved=rows(Array.isArray(result)?result.at(-1):result);
  if(!saved.length)throw new TypeError("No se pudo guardar la dirección de esta cuenta.");
  return(await this.listCustomerAddresses(customerId)).find(x=>x.id===id)??null;
 }
 async removeCustomerAddress(customerId,addressId){
  const r=await this.run("DELETE FROM customer_addresses WHERE customer_id=? AND id=?",[customerId,addressId]);
  return Number(r?.meta?.changes??0)>0;
 }
 async hasVerifiedPurchase(customerId,productId,orderId){const r=await this.first(`SELECT po.id FROM customers c JOIN public_orders po ON ((c.phone<>'' AND po.customer_phone=c.phone) OR (c.email<>'' AND lower(po.customer_email)=lower(c.email))) JOIN public_order_items i ON i.order_id=po.id WHERE c.id=? AND po.id=? AND i.product_id=? AND po.status IN ('delivered','completed') LIMIT 1`,[customerId,orderId,productId]);return Boolean(r);}
 async createReview(x){if(!await this.hasVerifiedPurchase(x.customerId,x.productId,x.orderId))throw new TypeError("La reseña requiere un pedido entregado que coincida con el cliente y el producto");const t=date(this.clock());await this.run(`INSERT INTO product_reviews(id,customer_id,product_id,public_order_id,rating,title,body,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',?,?)`,[x.id,x.customerId,x.productId,x.orderId,x.rating,x.title??"",x.body,t,t]);return{...x,status:"pending",createdAt:t};}
 async listPublicReviews(productId,{limit=30}={}){const r=await this.all(`SELECT r.id,r.rating,r.title,r.body,r.created_at,c.full_name FROM product_reviews r JOIN customers c ON c.id=r.customer_id WHERE r.product_id=? AND r.status='approved' AND c.is_active=1 ORDER BY r.created_at DESC LIMIT ?`,[productId,Math.max(1,Math.min(100,Number(limit)||30))]);return r.map(x=>({id:String(x.id),rating:Number(x.rating),title:String(x.title??""),body:String(x.body),customerName:String(x.full_name).split(/\s+/u)[0],createdAt:date(x.created_at)}));}
 async listReviews({status="pending",limit=100}={}){if(!["pending","approved","rejected","all"].includes(status))throw new TypeError("Estado de reseña inválido");const sql=`SELECT r.id,r.customer_id,r.product_id,r.public_order_id,r.rating,r.title,r.body,r.status,r.moderated_by,r.moderated_at,r.moderation_note,r.created_at,c.full_name,p.name AS product_name FROM product_reviews r JOIN customers c ON c.id=r.customer_id LEFT JOIN products p ON p.id=r.product_id ${status==="all"?"":"WHERE r.status=?"} ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END,r.created_at ASC LIMIT ?`;const r=await this.all(sql,status==="all"?[Math.max(1,Math.min(200,Number(limit)||100))]:[status,Math.max(1,Math.min(200,Number(limit)||100))]);return r.map(x=>({id:String(x.id),customerId:String(x.customer_id),customerName:String(x.full_name),productId:String(x.product_id),productName:String(x.product_name??""),orderId:String(x.public_order_id),rating:Number(x.rating),title:String(x.title??""),body:String(x.body),status:String(x.status),moderatedBy:x.moderated_by??null,moderatedAt:x.moderated_at?date(x.moderated_at):null,moderationNote:String(x.moderation_note??""),createdAt:date(x.created_at)}));}
 async moderateReview(id,{status,moderatedBy,note=""}){const c=await this.first("SELECT status FROM product_reviews WHERE id=?",[id]);if(!c)return null;if(c.status!=="pending")throw new TypeError("Solo se pueden moderar reseñas pendientes");const t=date(this.clock());const r=await this.run("UPDATE product_reviews SET status=?,moderated_by=?,moderated_at=?,moderation_note=?,updated_at=? WHERE id=? AND status='pending'",[status,moderatedBy,t,String(note),t,id]);if(Number(r?.meta?.changes??0)!==1)throw new Error("La reseña cambió durante la moderación");return(await this.listReviews({status})).find(x=>x.id===String(id))??null;}
 async listPromotions({limit=100}={}){
  const safeLimit=Math.max(1,Math.min(200,Number(limit)||100));
  const r=await this.all(`SELECT p.*,c.minor_unit FROM promotions p LEFT JOIN currencies c ON c.code=p.currency_code ORDER BY p.updated_at DESC,p.code ASC LIMIT ?`,[safeLimit]);
  return r.map(mapPromotion);
 }
 async savePromotion(input){
  const promotion=normalizePromotion(input,{now:this.clock()});
  const row=await this.first(`INSERT INTO promotions
   (id,code,description,discount_type,discount_basis_points,discount_amount_minor,currency_code,
    minimum_subtotal_minor,starts_at,ends_at,usage_limit,per_customer_limit,usage_count,
    product_ids,category_ids,is_active,created_at,updated_at)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,0,?::jsonb,?::jsonb,?,?,?)
   ON CONFLICT(id) DO UPDATE SET
    code=EXCLUDED.code,description=EXCLUDED.description,discount_type=EXCLUDED.discount_type,
    discount_basis_points=EXCLUDED.discount_basis_points,discount_amount_minor=EXCLUDED.discount_amount_minor,
    currency_code=EXCLUDED.currency_code,minimum_subtotal_minor=EXCLUDED.minimum_subtotal_minor,
    starts_at=EXCLUDED.starts_at,ends_at=EXCLUDED.ends_at,usage_limit=EXCLUDED.usage_limit,
    per_customer_limit=EXCLUDED.per_customer_limit,product_ids=EXCLUDED.product_ids,
    category_ids=EXCLUDED.category_ids,is_active=EXCLUDED.is_active,updated_at=EXCLUDED.updated_at
   RETURNING *`,[
    promotion.id,promotion.code,promotion.description,promotion.discountType,
    promotion.discountBasisPoints,promotion.discountAmountMinor,promotion.currencyCode,
    promotion.minimumSubtotalMinor,promotion.startsAt,promotion.endsAt,promotion.usageLimit,
    promotion.perCustomerLimit,JSON.stringify(promotion.productIds),JSON.stringify(promotion.categoryIds),
    promotion.isActive,promotion.createdAt,promotion.updatedAt,
   ]);
  if(!row)throw new Error("La promoción no se pudo guardar.");
  return mapPromotion(row);
 }

}
