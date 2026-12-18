(()=>{
 const form=document.getElementById('budget-form'); if(!form)return;
 const ids=['income','other-income','mortgage','energy','water','municipal','insurance','internet','groceries','transport','debts','other','savings'];
 const money=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0});
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const v=Object.fromEntries(ids.map(id=>[id,Math.max(0,Number(document.getElementById('budget-'+id).value)||0)]));
  const income=v.income+v['other-income'];
  const costs=v.mortgage+v.energy+v.water+v.municipal+v.insurance+v.internet+v.groceries+v.transport+v.debts+v.other;
  const left=income-costs-v.savings;
  document.getElementById('budget-total-income').textContent=money.format(income);
  document.getElementById('budget-total-costs').textContent=money.format(costs);
  document.getElementById('budget-total-savings').textContent=money.format(v.savings);
  document.getElementById('budget-remaining').textContent=money.format(left);
  document.getElementById('budget-result-message').textContent=left>=0?'Dit bedrag blijft over nadat je opgegeven uitgaven en spaardoel zijn betaald.':'Je uitgaven en spaardoel zijn hoger dan je inkomsten. Kijk welke posten je kunt aanpassen.';
  document.getElementById('budget-results').hidden=false;
 });
})();