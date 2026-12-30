import { mkdtempSync, readdirSync, rmSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { bin, run, readBackup } from './backup.mjs';

async function freePort(){
  const socket=createServer();
  socket.listen(0,'127.0.0.1');
  await once(socket,'listening');
  const {port}=socket.address();
  await new Promise(resolve=>socket.close(resolve));
  return port;
}

async function verify(){
  const scratchOnly=process.argv.includes('--scratch-only');
  const file=scratchOnly?undefined:readdirSync('backups').filter(x=>/^cohortos-.*\.enc$/.test(x)).sort().at(-1);
  if(!scratchOnly&&!file)throw Error('No encrypted snapshot');
  const sql=file?readBackup(join('backups',file)):undefined;
  const port=await freePort();
  const pass=randomBytes(24).toString('hex');
  const root=realpathSync('.');
  const dir=mkdtempSync(join(root,'.restore-'));
  const data=join(dir,'data');
  const mac=process.platform==='darwin';
  const mysqlBin=mac?resolve(process.env.XAMPP_MYSQL_BIN || '/Applications/XAMPP/xamppfiles/bin'):bin;
  const mysqlExe=join(mysqlBin,mac?'mariadb':'mysql.exe');
  const dumpExe=join(mysqlBin,mac?'mariadb-dump':'mysqldump.exe');
  const serverExe=mac?join(dirname(mysqlBin),'sbin','mariadbd'):join(bin,'mysqld.exe');
  const options={cwd:dir,env:{...process.env,MYSQL_PWD:pass}};
  const args=['--no-defaults','--protocol=tcp','--host=127.0.0.1','--port='+port,'--user=root','--default-character-set=utf8mb4'];
  let passwordSet=!mac;
  const mysql=(query,schema)=>run(mysqlExe,[...args,'-N','-B',...(schema?[schema]:[])],{
    ...options,env:passwordSet?options.env:{...process.env,MYSQL_PWD:''},input:query
  }).toString().trim();
  let server;
  let serverDiagnostic='';
  try{
    if(mac) run(join(mysqlBin,'mariadb-install-db'),['--no-defaults','--basedir='+dirname(mysqlBin),
      '--datadir='+data,'--auth-root-authentication-method=normal','--skip-test-db'],{cwd:dir});
    else run(join(bin,'mysql_install_db.exe'),['--datadir='+data,'--port='+port,'--password='+pass],{cwd:dir});
    server=spawn(serverExe,['--no-defaults','--basedir='+dirname(mysqlBin),'--datadir='+data,'--tmpdir='+dir,
      '--bind-address=127.0.0.1','--port='+port,'--skip-log-bin','--secure-file-priv='+dir,'--innodb-buffer-pool-size=128M',
      ...(mac?['--lower-case-table-names=1','--socket='+join(dir,'mysql.sock')]:[])],
      {cwd:dir,windowsHide:true,stdio:['ignore','ignore','pipe']});
    server.stderr.on('data',chunk=>{serverDiagnostic=(serverDiagnostic+chunk.toString()).slice(-2000)});
    let ready=false;
    for(let i=0;i<80&&server.exitCode===null;i++){
      await wait(250);
      try{ready=resolve(mysql('SELECT @@datadir'))===data}catch{continue}
      if(ready)break;
    }
    if(!ready)throw Error('Isolated MariaDB did not start: '+serverDiagnostic.replaceAll(pass,'[private]'));
    if(mac){
      mysql(`ALTER USER 'root'@'localhost' IDENTIFIED BY '${pass}';`);
      passwordSet=true;
      mysql('SELECT 1');
    }
    mysql('CREATE DATABASE fresh CHARACTER SET utf8mb4;');
    const url=schema=>'mysql://root:'+pass+'@127.0.0.1:'+port+'/'+schema;
    function prisma(schema,...command){
      console.log(schema,command[1]);
      const result=spawnSync(process.execPath,[resolve('node_modules/prisma/build/index.js'),...command],{
        cwd:resolve('apps/api'),env:{...process.env,DATABASE_URL:url(schema)},windowsHide:true,encoding:'utf8',maxBuffer:1024*1024
      });
      if(result.status!==0){
        const diagnostic=(result.stdout+'\n'+result.stderr)
          .replaceAll(pass,'[private]')
          .replace(/mysql:\/\/[^\s]+/g,'[private]')
          .replace(/(?:D:|C:)[\\/][^\s]+/gi,'[local path]');
        throw Error('Prisma '+command.join(' ')+' failed ('+(result.error?.code||result.status)+'): '+diagnostic.slice(-3000));
      }
    }
    const diff=schema=>{
      if(mac){
        console.log('Skipping case-sensitive Prisma table-name diff on case-insensitive macOS volume:',schema);
        return;
      }
      const result=spawnSync(process.execPath,[resolve('node_modules/prisma/build/index.js'),'migrate','diff','--from-schema-datasource','prisma/schema.prisma','--to-schema-datamodel','prisma/schema.prisma','--exit-code'],
        {cwd:resolve('apps/api'),env:{...process.env,DATABASE_URL:url(schema)},windowsHide:true,encoding:'utf8',maxBuffer:1024*1024});
      if(result.status!==0){
        const report=(result.stdout+'\n'+result.stderr).replaceAll(pass,'[private]').replace(/mysql:\/\/[^\s]+/g,'[private]');
        throw Error('Schema drift in '+schema+': '+report.slice(0,10000));
      }
    };
    if(sql){
      mysql('CREATE DATABASE restored CHARACTER SET utf8mb4;');
      mysql(sql,'restored');
      const dump=run(dumpExe,[...args,'--single-transaction','--quick','--skip-lock-tables','--skip-add-drop-table','--skip-add-locks','--hex-blob','--order-by-primary','--skip-comments','restored'],options);
      if(!dump.equals(sql))throw Error('Restored SQL differs from the authenticated snapshot');
      console.log('Restore and ordered dump comparison passed:',file);
      const legacy=mysql('SELECT id, enrollment FROM Student ORDER BY id','restored');
      const legacyAcademies=mysql('SELECT id, slug, active, school FROM Tenant ORDER BY id','restored');
      const hadInstituteType=mysql("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema='restored' AND table_name='Tenant' AND column_name='instituteType'")!=='0';
      const originalInstituteTypes=hadInstituteType
        ? mysql("SELECT id, COALESCE(instituteType, '') FROM Tenant ORDER BY id",'restored') : null;
      if(mysql("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='restored' AND table_name='_prisma_migrations'")==='0'){
        prisma('restored','migrate','resolve','--applied','00000000000000_baseline');
      }
      prisma('restored','migrate','deploy');
      diff('restored');
      if(mysql('SELECT COUNT(*) FROM AuditEvent WHERE hash IS NULL OR prevHash IS NULL OR ordinal IS NULL','restored')!=='0' ||
          mysql('SELECT COUNT(*) FROM CompanyAuditEvent WHERE hash IS NULL OR prevHash IS NULL OR ordinal IS NULL','restored')!=='0')
        throw Error('Historical audit backfill incomplete');
      if(mysql('SELECT id, enrollment FROM Student ORDER BY id','restored')!==legacy)throw Error('Enrollment changed');
      if(mysql('SELECT id, slug, active, school FROM Tenant ORDER BY id','restored')!==legacyAcademies)throw Error('Existing academy records changed');
      if(hadInstituteType){
        if(mysql("SELECT id, COALESCE(instituteType, '') FROM Tenant ORDER BY id",'restored')!==originalInstituteTypes)
          throw Error('Existing academy type changed');
      }else if(mysql('SELECT COUNT(*) FROM Tenant WHERE instituteType IS NOT NULL','restored')!=='0')
        throw Error('Existing academy type was guessed');
      if(mysql('SELECT COUNT(*) FROM Membership m LEFT JOIN PublicIdentity p ON p.tenantId=m.tenantId AND p.memberId=m.id WHERE p.id IS NULL','restored')!=='0')throw Error('Missing member ID');
      console.log('Upgrade rehearsal passed with original enrollments and member login IDs');
    }
    prisma('fresh','migrate','deploy');
    diff('fresh');
    console.log(mac?'Clean migration replay completed; table-name drift check skipped on this Mac volume':'Clean migration replay matches Prisma');
    if(process.argv.includes('--test-api')){
      const {testApi}=await import('../tests/security.mjs');
      const appPass=randomBytes(32).toString('hex');
      const excessivePass=randomBytes(32).toString('hex');
      mysql(`CREATE USER 'cohortos_app'@'127.0.0.1' IDENTIFIED BY '${appPass}'; GRANT SELECT, INSERT, UPDATE, DELETE ON fresh.* TO 'cohortos_app'@'127.0.0.1'; CREATE USER 'cohortos_excessive'@'127.0.0.1' IDENTIFIED BY '${excessivePass}'; GRANT SELECT, INSERT, UPDATE, DELETE, CREATE ON fresh.* TO 'cohortos_excessive'@'127.0.0.1';`);
      const appUrl=`mysql://cohortos_app:${appPass}@127.0.0.1:${port}/fresh`;
      const excessiveUrl=`mysql://cohortos_excessive:${excessivePass}@127.0.0.1:${port}/fresh`;
      await testApi(url('fresh'),await freePort(),dir,appUrl,excessiveUrl);
      const events=mysql("SELECT COUNT(*) FROM AuditEvent WHERE action IN ('BATCH_CREATED','STUDENT_REGISTERED','INTEGRATION_CONFIG_SAVED:SMTP')",'fresh');
      // Includes three concurrent student registrations after the roll import.
      if(events!=='20')throw Error('Unexpected audit event count');
      console.log('Transactional audit events verified');
    }
    prisma(scratchOnly?'fresh':'restored','migrate','status');
    console.log('Migration history verified on',scratchOnly?'scratch schema':'recovered copy');
  }catch(error){
    if(serverDiagnostic)error.message+='; isolated MariaDB: '+serverDiagnostic.replaceAll(pass,'[private]').slice(-2500);
    throw error;
  }finally{
    if(server?.pid&&server.exitCode===null){
      const stopped=once(server,'exit');
      server.kill();
      await stopped;
    }
    if(realpathSync(dir)===dir&&dirname(dir)===root&&basename(dir).startsWith('.restore-'))
      rmSync(dir,{recursive:true,maxRetries:6,retryDelay:250});
  }
}
async function start(){
  const scratch=process.argv.includes('--scratch-only');
  for(let attempt=1;attempt<=2;attempt++){
    try{return await verify()}
    catch(error){
      const transient=scratch && attempt===1 && (
        /Command failed: mysql_install_db\.exe/.test(error.message) ||
        /Isolated MariaDB did not start/.test(error.message) ||
        (/Prisma migrate deploy failed/.test(error.message) && /P1017|Server has closed the connection/.test(error.message))
      );
      if(!transient)throw error;
      console.warn('Isolated MariaDB startup was interrupted; retrying once with a fresh scratch directory.');
    }
  }
}
start().catch(error=>{console.error('Recovery check failed:',error.code==='ERR_ASSERTION'?error.stack?.split('\n').find(line=>/tests[\\/](?:security|owner-offline-recovery|production-guards|safe-errors|exam-load)\.mjs:/.test(line))||error.code:error.code||error.message);process.exitCode=1});
