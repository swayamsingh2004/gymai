import { Exercise } from "../models/exercise.model";
import { ApiError } from "../utils/ApiError";
import { asyncHandler } from "../utils/asyncHandler";
import { Workout } from "../models/workout.model";
import { ApiResponse } from "../utils/ApiResponse";
import { deleteCache } from "../services/cache.services";

const addExercise=asyncHandler(async(req,res)=>{
    const{workoutId,exerciseName,sets}=req.body;
    if (!workoutId || !exerciseName) {
    throw new ApiError(400, "workoutId and exerciseName are required")
}
    if (!sets || !Array.isArray(sets) || sets.length === 0) {
    throw new ApiError(400, "sets are required")
}
    const workout=await Workout.findOne({_id:workoutId,userId:req.user._id});
    if(!workout){
        throw new ApiError(404,"Workout not found")
    }
    const exercise=await Exercise.create({
        workoutId:workoutId,
        exerciseName:exerciseName,
        sets:sets


    })
    req.log.info({ userId: req.user._id, workoutId: workoutId, exerciseId: exercise._id }, "Exercise created")
    await deleteCache(req.user._id.toString())

    
    
    res.status(201).json(new ApiResponse(201,exercise,"Created Succesfully"))
})
const getExercises=asyncHandler(async(req,res)=>{
    const workoutId=req.params.workoutId;
    if(!workoutId){
        throw new ApiError(400,"Workout Id not Found");

    }
    const workout=await Workout.findOne({_id:workoutId,userId:req.user._id});
    if(!workout){
        throw new ApiError(404,"Workout not found")
    }
    const exercise=await Exercise.find({workoutId});
    req.log.info({ userId: req.user._id, workoutId: workoutId }, "Fetched exercises")
    res.status(200).json(new ApiResponse(200,exercise,"fetched succesfully"))
})
export{addExercise,getExercises}