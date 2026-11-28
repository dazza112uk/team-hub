import { getUser } from '@netlify/identity';
import worker from '../../dist/server/index.js';
import { stagingStorage } from '../storage.mjs';

export const config = {path:'/api/*'};

export default async function handler(request) {
  try {
    const user=await getUser();
    if (!user?.id || !user.email || !user.confirmedAt) {
      return Response.json({error:'Sign in with your work email to open Team HUB.'},
        {status:401,headers:{'Cache-Control':'no-store'}});
    }
    return await worker.fetch(request, {
      ...stagingStorage(process.env),
      authenticatedUser:{id:'netlify:'+user.id,email:user.email}
    });
  } catch {
    return Response.json({error:'Team HUB staging is unavailable. Contact your administrator.'},
      {status:503,headers:{'Cache-Control':'no-store'}});
  }
}
