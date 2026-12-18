(()=>{
 const monthly=document.getElementById('growth-monthly'); if(!monthly)return;
 const rate=document.getElementById('growth-return');
 const money=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0});
 const calc=(years,amount,annual)=>{const r=Math.pow(1+annual/100,1/12)-1,n=years*12;let value=0;for(let i=0;i<n;i++)value=(value+amount)*(1+r);return {total:value,paid:n*amount};};
 const draw=(prefix,result,max)=>{document.getElementById(prefix+'-total').textContent='± '+money.format(result.total);document.getElementById(prefix+'-principal').style.width=(result.paid/max*100)+'%';document.getElementById(prefix+'-growth').style.width=(Math.max(0,result.total-result.paid)/max*100)+'%';};
 const update=()=>{const amount=Number(monthly.value),r=Number(rate.value),a=calc(42,amount,r),b=calc(32,amount,r),max=Math.max(a.total,b.total,1);
 document.getElementById('growth-monthly-value').textContent=money.format(amount);document.getElementById('growth-return-value').textContent=r.toLocaleString('nl-NL')+'%';
 draw('growth-age25',a,max);draw('growth-age35',b,max);
 const diff=a.total-b.total,extra=a.paid-b.paid;
 document.getElementById('growth-conclusion').textContent='Tien jaar eerder beginnen kan ongeveer '+money.format(diff)+' meer opleveren, terwijl je '+money.format(extra)+' meer inlegt.';
 };
 monthly.addEventListener('input',update);rate.addEventListener('input',update);update();
})();