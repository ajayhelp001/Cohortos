const backend=process.env.API_URL||'http://127.0.0.1:4000';
export default {devIndicators:false,async rewrites(){return [{source:'/backend/:path*',destination:backend+'/:path*'}]},async headers(){return [{source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'DENY'}]}]}};
