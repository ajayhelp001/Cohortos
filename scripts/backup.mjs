import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

export const bin=resolve(process.env.XAMPP_MYSQL_BIN || 'D:/xampp/mysql/bin');
export const maxBuffer=128*1024*1024;
const keyFile='.private/backup.key';
const magic=Buffer.from('COHORT01');

export function run(exe,args,options={}){
  const r=spawnSync(exe,args,{windowsHide:true,maxBuffer,...options});
  if(r.status!==0)throw Error('Command failed: '+exe.split(/[\\/]/).pop()+' ('+(r.error?.code||r.status)+'). Output withheld to protect data.');
  return r.stdout;
}

export function readBackup(file){
  const data=readFileSync(file);
  if(!data.subarray(0,8).equals(magic))throw Error('Unexpected backup format');
  const dec=createDecipheriv('aes-256-gcm',readFileSync(keyFile),data.subarray(8,20));
  dec.setAuthTag(data.subarray(20,36));
  const compressed=Buffer.concat([dec.update(data.subarray(36)),dec.final()]);
  return gunzipSync(compressed,{maxOutputLength:maxBuffer});
}

export function backup(){
  const config=parseEnv(readFileSync('apps/api/.env','utf8'));
  if(!URL.canParse(config.DATABASE_URL))throw Error('Invalid local database configuration');
  const db=new URL(config.DATABASE_URL);
  if(db.protocol!=='mysql:'||!['localhost','127.0.0.1'].includes(db.hostname)||db.port!=='3306'||db.pathname!=='/cohortos')
    throw Error('Expected the local XAMPP cohortos database on 3306');
  mkdirSync('.private',{recursive:true,mode:0o700});
  mkdirSync('backups',{recursive:true,mode:0o700});
  if(!existsSync(keyFile)&&readdirSync('backups').some(name=>name.endsWith('.enc')))
    throw Error('Restore the original backup key before taking another snapshot');
  if(!existsSync(keyFile))writeFileSync(keyFile,randomBytes(32),{flag:'wx',mode:0o600});
  const args=['--no-defaults','--protocol=tcp','--host=127.0.0.1','--port=3306','--user='+decodeURIComponent(db.username),'--default-character-set=utf8mb4'];
  const options={env:{...process.env,MYSQL_PWD:decodeURIComponent(db.password)}};
  const tables=run(join(bin,'mysql.exe'),[...args,'-N','-B','cohortos','-e',
    'SELECT ENGINE FROM information_schema.tables WHERE table_schema=database()'],options).toString().trim().split(/\r?\n/);
  if(!tables.length||tables.some(engine=>engine!=='InnoDB'))throw Error('Expected InnoDB tables only');
  const sql=run(join(bin,'mysqldump.exe'),[...args,'--single-transaction','--quick','--skip-lock-tables','--skip-add-drop-table','--skip-add-locks','--hex-blob','--order-by-primary','--skip-comments','cohortos'],options);
  if((sql.toString().match(/^CREATE TABLE /gm)||[]).length!==tables.length)throw Error('Incomplete dump');
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',readFileSync(keyFile),iv);
  const payload=Buffer.concat([cipher.update(gzipSync(sql)),cipher.final()]);
  const file='backups/cohortos-'+new Date().toISOString().replace(/:/g,'-')+'.enc';
  writeFileSync(file+'.partial',Buffer.concat([magic,iv,cipher.getAuthTag(),payload]),{flag:'wx',mode:0o600});
  if(!readBackup(file+'.partial').equals(sql))throw Error('Backup verification failed');
  renameSync(file+'.partial',file);
  console.log('Encrypted and authenticated',tables.length,'tables:',file);
  return file;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{backup()}catch(error){console.error('Backup failed:',error.code||error.message.replace(/mysql:\/\/\S+/g,'[private]'));process.exitCode=1}
}
