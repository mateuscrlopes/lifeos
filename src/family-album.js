import { createClient } from '@supabase/supabase-js';
import express from 'express';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';
const bucket='family-adventure-album', table='family_adventure_album';
const allowed=id=>typeof id==='string'&&(id==='portrait'||/^(1-0[1-7]|2-0[1-6]|3-0[1-6]|4-01)$/.test(id));
const client=config.supabaseServiceKey?createClient(config.supabaseUrl,config.supabaseServiceKey,{auth:{persistSession:false,autoRefreshToken:false}}):null;
function assert(result){if(result.error)throw result.error;return result.data}
async function row(id){return assert(await client.from(table).select('id,done,photo_path,photo_type,photo_name,updated_at').eq('id',id).maybeSingle())}
async function update(id,values){return assert(await client.from(table).upsert({id,...values,updated_at:new Date().toISOString()},{onConflict:'id'}).select('id,done,photo_path,photo_type,photo_name,updated_at').single())}
async function drop(path){if(path){const r=await client.storage.from(bucket).remove([path]);if(r.error)console.error('Album old object cleanup failed')}}
function validateJPEG(b){return Buffer.isBuffer(b)&&b.length>100&&b.length<=6000000&&b[0]===255&&b[1]===216&&b[2]===255&&b.at(-2)===255&&b.at(-1)===217}
async function photo(id,b){if(!validateJPEG(b))throw Object.assign(new Error('invalid image'),{status:400});const old=await row(id),path=id+'/'+randomUUID()+'.jpg';assert(await client.storage.from(bucket).upload(path,b,{contentType:'image/jpeg',cacheControl:'0',upsert:false}));let saved;try{saved=await update(id,{photo_path:path,photo_type:'image/jpeg',photo_name:id+'.jpg',...(id==='portrait'?{}:{done:true})})}catch(e){await drop(path);throw e}await drop(old?.photo_path);return saved}
async function removePhoto(id,done){const old=await row(id);if(!old){await update(id,{done:!!done});return}await update(id,{photo_path:null,photo_type:null,photo_name:null,done:!!done});await drop(old.photo_path)}
export function registerFamilyAlbum(app,{authorized,enabled,headers}){
 const wrap=fn=>async(req,res)=>{headers(res);if(!enabled())return res.sendStatus(404);if(!authorized(req))return res.sendStatus(401);if(!client)return res.sendStatus(503);try{await fn(req,res)}catch(e){console.error('Private album operation failed:',e?.code||e?.status||'error');res.status(e.status===400?400:503).json({error:'Não foi possível acessar o álbum. Tente novamente.'})}};
 const valid=(req,res)=>{if(!allowed(req.params.id)){res.sendStatus(400);return false}return true};
 app.get('/henzo/records',wrap(async(req,res)=>{const rows=assert(await client.from(table).select('id,done,photo_path,photo_name,updated_at').neq('id','portrait'));res.json(rows.map(r=>({id:r.id,done:r.done,hasPhoto:!!r.photo_path,name:r.photo_name,at:r.updated_at}))) }));
 app.get('/henzo/records/:id/photo',wrap(async(req,res)=>{if(!valid(req,res))return;const r=await row(req.params.id);if(!r?.photo_path)return res.sendStatus(404);const blob=assert(await client.storage.from(bucket).download(r.photo_path));res.type('image/jpeg').send(Buffer.from(await blob.arrayBuffer()))}));
 app.put('/henzo/records/:id/photo',express.raw({type:'application/octet-stream',limit:'6mb'}),wrap(async(req,res)=>{if(!valid(req,res))return;await photo(req.params.id,req.body);res.json({ok:true})}));
 app.patch('/henzo/records/:id',wrap(async(req,res)=>{if(!valid(req,res)||req.params.id==='portrait')return res.headersSent?undefined:res.sendStatus(400);if(typeof req.body?.done!=='boolean')return res.sendStatus(400);if(req.body.removePhoto===true)await removePhoto(req.params.id,req.body.done);else await update(req.params.id,{done:req.body.done});res.json({ok:true})}));
 app.delete('/henzo/records/:id',wrap(async(req,res)=>{if(!valid(req,res)||req.params.id==='portrait')return res.headersSent?undefined:res.sendStatus(400);const r=await row(req.params.id);assert(await client.from(table).delete().eq('id',req.params.id));await drop(r?.photo_path);res.json({ok:true})}));
 app.delete('/henzo/records',wrap(async(req,res)=>{const rows=assert(await client.from(table).select('id,photo_path').neq('id','portrait'));assert(await client.from(table).delete().neq('id','portrait'));for(const r of rows)await drop(r.photo_path);res.json({ok:true})}));
 app.get('/henzo/foto',wrap(async(req,res)=>{const r=await row('portrait');if(!r?.photo_path)return res.sendStatus(404);const blob=assert(await client.storage.from(bucket).download(r.photo_path));res.type('image/jpeg').send(Buffer.from(await blob.arrayBuffer()))}));
 app.post('/henzo/foto',wrap(async(req,res)=>{const s=req.body?.photo;if(typeof s!=='string'||s.length>1500000||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))return res.sendStatus(400);await photo('portrait',Buffer.from(s,'base64'));res.json({ok:true})}));
}
