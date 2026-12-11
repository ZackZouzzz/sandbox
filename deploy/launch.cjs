// Installed as ~/sanguo-demo/server.cjs for the existing user service.
const fs=require('fs'),path=require('path');
const root=__dirname;
const webRoot=fs.realpathSync(path.join(root,'public-current'));
process.env.SANGUO_WEB_ROOT=webRoot;
process.env.SANGUO_TRIAL_DIR=path.join(root,'trial-accounts');
require(path.join(path.dirname(webRoot),'deploy','server.cjs'));
