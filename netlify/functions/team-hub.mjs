import { randomBytes } from 'node:crypto';
import { admin, getUser } from '@netlify/identity';
import worker from '../../dist/server/index.js';
import { stagingStorage } from '../storage.mjs';

export const config = {path:'/api/*'};

async function provisionLogin(email) {
  try {
    return await admin.createUser({email,password:randomBytes(32).toString('base64url')});
  } catch (error) {
    if (![400,409,422].includes(error.status)) throw error;
    const perPage=100;
    for (let page=1; ; page++) {
      const users=await admin.listUsers({page,perPage});
      const existing=users.find(user=>user.email?.toLowerCase()===email);
      if (existing) return existing;
      if (users.length<perPage) throw error;
    }
  }
}

export default async function handler(request) {
  try {
    const user=await getUser();
    if (!user?.id || !user.email) {
      return Response.json({error:'Sign in with your work email to open Team HUB.'},
        {status:401,headers:{'Cache-Control':'no-store'}});
    }
    return await worker.fetch(request, {
      ...stagingStorage(process.env),
      authenticatedUser:{id:'netlify:'+user.id,email:user.email},
      provisionLogin
    });
  } catch {
    return Response.json({error:'Team HUB staging is unavailable. Contact your administrator.'},
      {status:503,headers:{'Cache-Control':'no-store'}});
  }
}
