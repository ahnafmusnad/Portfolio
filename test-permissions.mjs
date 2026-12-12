import { PGlite } from '@electric-sql/pglite'
import fs from 'fs'
import assert from 'node:assert/strict'
const pg = new PGlite()
const sql = fs.readFileSync('setup.sql', 'utf8')
await pg.exec(`create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as 'select current_setting(''app.uid'')::uuid';
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create table storage.objects(bucket_id text);
insert into auth.users values('00000000-0000-4000-8000-000000000001','${sql.match(/email='([^']+)'/)[1]}',now());`)
await pg.exec(sql)
const insert = `insert into public.drafts(id,kind,slug,title,content) values(gen_random_uuid(),'post','hello','Test','{}')`
await pg.exec(
  `set role authenticated;set app.uid='00000000-0000-4000-8000-000000000001';${insert};insert into public.published select *,now() from public.drafts;update public.published set title='Updated';`,
)
assert.equal((await pg.query('select * from revisions')).rows.length, 2)
await pg.exec(`set app.uid='00000000-0000-4000-8000-000000000002'`)
assert.equal((await pg.query('select * from drafts')).rows.length, 0)
assert.equal((await pg.query('select * from revisions')).rows.length, 0)
await assert.rejects(pg.query(insert))
await assert.rejects(
  pg.query(
    `insert into published(id,kind,slug,title,content) values(gen_random_uuid(),'post','forbidden','No','{}')`,
  ),
)
await pg.exec('delete from published;set role anon')
await assert.rejects(pg.query('select * from drafts'))
await assert.rejects(pg.query(insert))
assert.equal((await pg.query('select * from published')).rows.length, 1)
console.log('Studio permission checks passed')
await pg.close()
