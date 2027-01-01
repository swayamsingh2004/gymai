import Redis from "ioredis";
const redis=new Redis(process.env.UPSTASH_REDIS_URL!)
async function setCache(key:string,value:any){
    await redis.setex(key,86400,JSON.stringify(value));

}
async function getCached(key:string){
    const data=await redis.get(key);
    if(!data){
        return null;
    }
    return JSON.parse(data);
}
async function deleteCache(key: string) {
    await redis.del(key)
}
// Only one caller can hold a lock. It expires by itself, so a crash can't block a user forever.
async function acquireLock(key:string,token:string,ttlMs:number){
    const reply=await redis.set(key,token,"PX",ttlMs,"NX");
    return reply==="OK";
}
// Delete the lock only if it is still ours. The script makes the check and the delete one atomic step.
async function releaseLock(key:string,token:string){
    const script=`if redis.call("get",KEYS[1])==ARGV[1] then return redis.call("del",KEYS[1]) end return 0`;
    await redis.eval(script,1,key,token);
}
export{getCached,setCache,deleteCache,acquireLock,releaseLock,redis}