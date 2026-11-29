// Phase B ports (PHASE_B_DESIGN s4), web twin of native/src/core/ports.ts. Types only in native; here the shapes are documented as JSDoc.
// Result types, not exceptions, cross the port: Res<T> = {ok:true,value} | {ok:false, kind: ErrKind, retryAfterMs?}.
export const ERR_KINDS = ["offline", "unauthorized", "rate_limited", "upgrade_required", "conflict", "server", "unknown"];
export const SIGN_IN_METHODS = ["email_code", "apple", "google"];
/**
 * @typedef {{userId:string, provider:string, createdAt:number}} AuthSession
 * @typedef {{key:string, value:unknown, t:number, deleted?:boolean, serverT?:number}} FieldRecord
 * @typedef {{records:FieldRecord[], cursor:string, serverNow:number}} PullResult
 * @typedef {{accepted:string[], rejected:{key:string, kind:"stale"|"invalid"}[], cursor:string, serverNow:number}} PushResult
 * @typedef {{current():Promise<AuthSession|null>, signIn(method:string):Promise<object>, signOut():Promise<object>, reauthenticate():Promise<object>, deleteIdentity():Promise<object>, onChange(cb:Function):Function}} AuthPort
 * @typedef {{pull(since:string|null):Promise<object>, push(records:FieldRecord[], baseCursor:string|null):Promise<object>, deleteAllData():Promise<object>, exportData?():Promise<object>}} SyncPort
 */
