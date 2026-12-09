const {defineConfig,devices}=require('@playwright/test');
module.exports=defineConfig({
 testDir:'./tests',testMatch:'browser.spec.cjs',timeout:45000,expect:{timeout:10000},workers:1,
 reporter:[['list'],['html',{open:'never'}]],
 use:{serviceWorkers:'block',locale:'zh-CN',baseURL:'http://127.0.0.1:4173',trace:'retain-on-failure',screenshot:'only-on-failure',acceptDownloads:true},
 projects:[
 {name:'desktop-chromium',use:{...devices['Desktop Chrome']}},
 {name:'mobile-chromium',use:{...devices['Pixel 7']}},
 {name:'mobile-webkit',use:{...devices['iPhone 13']}}
 ],
 webServer:{command:'python3 -m http.server 4173 --bind 127.0.0.1',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:20000}
});
