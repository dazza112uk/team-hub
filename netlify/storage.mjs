import { createClient } from '@libsql/client/web';
import { getStore } from '@netlify/blobs';

export function database(client) {
  return {
    batch: statements=>client.batch(statements.map(statement=>statement.query),'write'),
    prepare(sql) {
      return {
        bind(...args) {
          const query={sql,args};
          async function execute() {
            return client.execute(query);
          }
          return {
            query,
            all: async()=>({results:(await execute()).rows}),
            first: async()=>(await execute()).rows[0] ?? null,
            run: async()=>({meta:{changes:(await execute()).rowsAffected}})
          };
        }
      };
    }
  };
}

export function stagingStorage(env) {
  const {TURSO_DATABASE_URL:url,TURSO_AUTH_TOKEN:authToken,PEOPLE_HUB_ADMIN_EMAIL:adminEmail}=env;
  if (!url || !authToken || !adminEmail) throw new Error('Staging environment is incomplete.');
  const db=createClient({url,authToken});
  const blobs=getStore({name:'team-hub-private-documents',consistency:'strong',region:'eu-central-1'});
  return {
    DB:database(db),
    PEOPLE_HUB_ADMIN_EMAIL:adminEmail,
    maxDocumentBytes:4*1024*1024,
    DOCUMENTS:{
      put: (key,data)=>blobs.set(key,data instanceof Uint8Array ? data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength) : data),
      delete: key=>blobs.delete(key),
      async get(key) {
        const body=await blobs.get(key,{type:'arrayBuffer'});
        return body===null ? null : {body,size:body.byteLength};
      }
    }
  };
}
