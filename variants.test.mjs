import {test} from 'node:test';
import assert from 'node:assert/strict';
import {qualities,variantPlan} from './variants.mjs';
const info={height:1040,videoCodec:'h264',pixelFormat:'yuv420p',audioTracks:[{index:2,codec:'ac3',channels:6},{index:3,codec:'aac',channels:2}]};
test('original H264 preserves video while converting AC3',()=>assert.deepEqual(variantPlan(info,1040,2),{copyVideo:true,copyAudio:false}));
test('AAC stereo can be copied',()=>assert.deepEqual(variantPlan(info,1040,3),{copyVideo:true,copyAudio:true}));
test('resizing or incompatible video requires encoding',()=>{assert.equal(variantPlan(info,720,2).copyVideo,false);assert.equal(variantPlan({...info,videoCodec:'hevc'},1040,2).copyVideo,false);});
test('offers bandwidth-friendly qualities and 720p upscale for small sources',()=>{
 assert.deepEqual(qualities({height:240}),[720]);
 assert.deepEqual(qualities({height:480}),[360,720]);
 assert.deepEqual(qualities({height:620}),[360,480,720]);
 assert.deepEqual(qualities({height:692}),[360,480,720]);
 assert.deepEqual(qualities({height:720}),[360,480]);
 assert.deepEqual(qualities({height:2160}),[360,480,720,1080]);
});
