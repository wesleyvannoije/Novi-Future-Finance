document.addEventListener('DOMContentLoaded',()=>{
  const form=document.getElementById('box3-calculator-form');
  if(!form) return;
  const get=id=>document.getElementById(id);
  const euro=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',minimumFractionDigits:2,maximumFractionDigits:2});
  const percent=new Intl.NumberFormat('nl-NL',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
  const feedback=get('box3-feedback');
  const results=get('box3-results');
  const write=(id,value)=>{const node=get(id);if(node)node.textContent=value;};
  form.addEventListener('submit',event=>{
    event.preventDefault();
    feedback.textContent='';
    results.hidden=true;
    if(!form.reportValidity()) return;
    try{
      const value=id=>Number(get(id).value);
      const capital=value('box3-capital');
      const persons=value('box3-persons');
      const allowance=value('box3-allowance');
      const bankForfait=value('box3-bank-forfait')/100;
      const investmentForfait=value('box3-investment-forfait')/100;
      const taxRate=value('box3-tax-rate')/100;
      const savingsRate=value('box3-savings-rate')/100;
      const investmentRate=value('box3-investment-rate')/100;
      const inputs=[capital,persons,allowance,bankForfait,investmentForfait,taxRate,savingsRate,investmentRate];
      if(inputs.some(n=>!Number.isFinite(n))||capital<0||capital>100000000||![1,2].includes(persons)||allowance<0||allowance>100000000||bankForfait<0||bankForfait>1||investmentForfait<0||investmentForfait>1||taxRate<0||taxRate>1||savingsRate<0||savingsRate>1||investmentRate< -1||investmentRate>1){
        throw new Error('Controleer je invoer. Vermogen en heffingsvrij vermogen moeten positief zijn; percentages moeten binnen een realistisch bereik liggen.');
      }
      const taxFree=persons*allowance;
      const taxableBase=Math.max(0,capital-taxFree);
      const taxableShare=capital===0?0:taxableBase/capital;
      const savingsTax=capital*bankForfait*taxableShare*taxRate;
      const investmentTax=capital*investmentForfait*taxableShare*taxRate;
      const savingsGross=capital*savingsRate;
      const investmentGross=capital*investmentRate;
      const savingsNet=savingsGross-savingsTax;
      const investmentNet=investmentGross-investmentTax;
      const savingsNetRate=capital===0?0:savingsNet/capital;
      const investmentNetRate=capital===0?0:investmentNet/capital;
      const difference=investmentNet-savingsNet;
      const breakEven=capital===0?0:savingsNet/capital+investmentTax/capital;
      write('box3-result-capital',euro.format(capital));
      write('box3-result-taxfree',euro.format(taxFree));
      write('box3-result-taxable',euro.format(taxableBase));
      write('box3-savings-tax',euro.format(savingsTax));
      write('box3-investment-tax',euro.format(investmentTax));
      write('box3-savings-gross',euro.format(savingsGross));
      write('box3-investment-gross',euro.format(investmentGross));
      write('box3-savings-net',euro.format(savingsNet));
      write('box3-investment-net',euro.format(investmentNet));
      write('box3-savings-net-rate',percent.format(savingsNetRate));
      write('box3-investment-net-rate',percent.format(investmentNetRate));
      write('box3-difference',euro.format(Math.abs(difference)));
      write('box3-break-even',percent.format(breakEven));
      const intro=capital===0?'Je hebt € 0 ingevuld. Er is daarom geen netto-opbrengst of Box 3-belasting berekend.':taxableBase===0?'Je vermogen blijft onder het gezamenlijke heffingsvrije vermogen. Op basis van deze invoer betaal je geen Box 3-belasting.':`Over het deel boven het heffingsvrije vermogen wordt in deze berekening Box 3-belasting meegenomen: ${euro.format(savingsTax)} bij sparen en ${euro.format(investmentTax)} bij beleggen.`;
      write('box3-conclusion-intro',intro);
      const comparison=difference>0?`Op basis van het ingevulde verwachte rendement levert beleggen netto ${euro.format(difference)} per jaar meer op dan sparen.`:difference<0?`Op basis van het ingevulde verwachte rendement levert sparen netto ${euro.format(-difference)} per jaar meer op dan beleggen.`:'Sparen en beleggen leveren op basis van de ingevulde aannames netto evenveel op.';
      write('box3-conclusion-comparison',comparison);
      write('box3-conclusion-breakeven',capital===0?'Bij € 0 vermogen is geen break-evenrendement van toepassing.':`Beleggen komt in deze vergelijking op hetzelfde nettoresultaat uit als sparen bij een bruto beleggingsrendement van ${percent.format(breakEven)} per jaar. Boven dat percentage is de berekende netto-opbrengst hoger dan bij sparen; eronder lager.`);
      const warning=get('box3-warning');
      const warningText=investmentRate<investmentForfait&&investmentTax>0?`Let op: het verwachte beleggingsrendement (${percent.format(investmentRate)}) ligt onder het fictieve rendement (${percent.format(investmentForfait)}). Via de tegenbewijsregeling kan mogelijk een lagere belasting gelden dan deze forfaitaire berekening laat zien. Deze tool rekent dat niet door.`:'';
      warning.textContent=warningText;
      warning.hidden=!warningText;
      results.hidden=false;
      results.scrollIntoView?.({behavior:'smooth',block:'nearest'});
    }catch(error){
      feedback.textContent=error instanceof Error?error.message:'De rekentool kon de berekening niet uitvoeren. Controleer je invoer en probeer het opnieuw.';
    }
  });
});
