import { randomUUID } from "crypto";
import { asyncHandler } from "../utils/asyncHandler";
import { Exercise } from "../models/exercise.model";
import { Workout } from "../models/workout.model";
import { acquireLock, getCached, releaseLock, setCache } from "../services/cache.services";
import { ApiResponse } from "../utils/ApiResponse";
import { analyzeWorkouts } from "../services/groq.service";
import { ApiError } from "../utils/ApiError";

const LOCK_TTL_MS=60_000     // longer than the slowest Groq call, including its retries
const WAIT_STEP_MS=500
const MAX_WAIT_STEPS=40      // wait up to 20 seconds for the other request

// Another request is already calling Groq for this user, so wait for its result.
async function waitForCache(key:string){
    for(let step=0;step<MAX_WAIT_STEPS;step++){
        await new Promise((resolve)=>setTimeout(resolve,WAIT_STEP_MS))
        const cached=await getCached(key)
        if(cached) return cached
    }
    return null
}

const ai=asyncHandler(async(req,res)=>{
    const userId=req.user._id;
    const key=userId.toString();
    const cached= await getCached(key)
    if(cached){
        req.log.info({ userId: req.user._id }, "Returning cached analysis")
       return  res.status(200).json(new ApiResponse(200,cached,"Cached"));


    }

    const lockKey=`lock:ai:${key}`
    const token=randomUUID()
    const gotLock=await acquireLock(lockKey,token,LOCK_TTL_MS)
    if(!gotLock){
        const result=await waitForCache(key)
        if(!result){
            throw new ApiError(503,"Analysis is already in progress, please try again shortly")
        }
        req.log.info({ userId }, "Returning analysis from a parallel request")
        return res.status(200).json(new ApiResponse(200,result,"Cached"))
    }

    try{
        // The cache may have been filled between our first check and getting the lock.
        const filled=await getCached(key)
        if(filled){
            return res.status(200).json(new ApiResponse(200,filled,"Cached"))
        }
        const workouts = await Workout.find({ userId })
        const workoutsWithExercises = await Promise.all(
            workouts.map(async (workout) => {
                const exercises = await Exercise.find({ workoutId: workout._id })
                return { ...workout.toObject(), exercises }
            })
        )
        const result=await analyzeWorkouts(workoutsWithExercises);
        if(!result){
            throw new ApiError(400,"Error occured while analysing")
        }
        await setCache(key,result)
        req.log.info({ userId }, "Workout analysis completed")
        return res.status(200).json(new ApiResponse(200,result,"Succesfull"))
    }finally{
        // If this fails, the lock still expires by itself, so don't break a good response.
        await releaseLock(lockKey,token).catch((err)=>req.log.error({ err }, "Could not release AI lock"))
    }
})
export {ai}