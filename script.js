document.addEventListener('DOMContentLoaded',()=>{
  const menuButton=document.querySelector('.menu-toggle');
  const nav=document.querySelector('nav');
  if(menuButton&&nav){
    menuButton.addEventListener('click',()=>{
      const open=nav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded',String(open));
      menuButton.setAttribute('aria-label',open?'Menu sluiten':'Menu openen');
      menuButton.textContent=open?'×':'☰';
    });
  }

  document.querySelectorAll('.nav-dropdown-toggle').forEach(button=>{
    button.addEventListener('click',()=>{
      const dropdown=button.closest('.nav-dropdown');
      const open=dropdown.classList.toggle('open');
      button.setAttribute('aria-expanded',String(open));
    });
  });
  document.addEventListener('click',event=>{
    document.querySelectorAll('.nav-dropdown.open').forEach(dropdown=>{
      if(!dropdown.contains(event.target)){
        dropdown.classList.remove('open');
        dropdown.querySelector('.nav-dropdown-toggle')?.setAttribute('aria-expanded','false');
      }
    });
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape') document.querySelectorAll('.nav-dropdown.open').forEach(dropdown=>{
      dropdown.classList.remove('open');
      dropdown.querySelector('.nav-dropdown-toggle')?.setAttribute('aria-expanded','false');
    });
  });

  const backToTop=document.createElement('button');
  backToTop.className='back-to-top';
  backToTop.type='button';
  backToTop.setAttribute('aria-label','Terug naar boven');
  backToTop.title='Terug naar boven';
  backToTop.innerHTML='⬆';
  document.body.append(backToTop);
  const updateBackToTop=()=>backToTop.classList.toggle('visible',window.scrollY>320);
  window.addEventListener('scroll',updateBackToTop,{passive:true});
  updateBackToTop();
  backToTop.addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));

  const calculator=document.querySelector('#borrowing-capacity-form');
  if(calculator){
    const incomeMode=document.querySelector('#income-mode');
    const partnerFields=document.querySelector('#partner-income-fields');
    const annualFields=document.querySelector('#annual-income-fields');
    const annualIncomeInput=document.querySelector('#annual-income');
    const partner1Monthly=document.querySelector('#partner1-monthly');
    const feedback=document.querySelector('#calculator-feedback');
    const results=document.querySelector('#calculator-results');
    const euro=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:0});
    const updateIncomeMode=()=>{
      const usePartners=incomeMode.value==='partners';
      partnerFields.hidden=!usePartners;
      annualFields.hidden=usePartners;
      partner1Monthly.required=false;
      annualIncomeInput.required=!usePartners;
    };
    incomeMode.addEventListener('change',updateIncomeMode);
    updateIncomeMode();
    calculator.addEventListener('submit',async event=>{
      event.preventDefault();
      feedback.textContent='';
      results.hidden=true;
      let annualIncome;
      let incomeFormula;
      if(incomeMode.value==='partners'){
        const calculatePartnerIncome=(monthlyId,bonusId,holidayId,partnerLabel)=>{
          const monthly=Number(document.querySelector(monthlyId).value)||0;
          const bonus=Number(document.querySelector(bonusId).value)||0;
          const holiday=Number(document.querySelector(holidayId).value)||0;
          const annualBase=monthly*12;
          const annual=annualBase+bonus+annualBase*(holiday/100);
          const percentageText=new Intl.NumberFormat('nl-NL',{style:'percent',maximumFractionDigits:1}).format(holiday/100);
          return {annual,hasIncome:monthly>0||bonus>0,formula:`${partnerLabel}: (${euro.format(monthly)} × 12) + ${euro.format(bonus)} bonus + (${percentageText} × ${euro.format(annualBase)}) vakantietoeslag = ${euro.format(annual)}`};
        };
        const partner1=calculatePartnerIncome('#partner1-monthly','#partner1-thirteenth','#partner1-holiday','Partner 1');
        const partner2=calculatePartnerIncome('#partner2-monthly','#partner2-thirteenth','#partner2-holiday','Partner 2');
        annualIncome=partner1.annual+partner2.annual;
        incomeFormula=[partner1.formula,partner2.hasIncome?partner2.formula:'Partner 2: niet ingevuld'].join(' · ');
      }else{
        annualIncome=Number(annualIncomeInput.value);
        incomeFormula=`Ingevuld bruto toetsinkomen: ${euro.format(annualIncome)} per jaar`;
      }
      if(!Number.isFinite(annualIncome)||annualIncome<1||annualIncome>100000000){
        feedback.textContent='Het gezamenlijke bruto toetsinkomen moet tussen € 1 en € 100.000.000 liggen.';
        return;
      }
      try{
        const response=await fetch('assets/lti-2026.json?v=20261126');
        if(!response.ok) throw new Error('Tabel niet beschikbaar');
        const table=await response.json();
        const roundedIncome=Math.ceil(annualIncome/1000)*1000;
        if(roundedIncome>table.incomes[table.incomes.length-1]){
          feedback.textContent=`Je invoer is geldig, maar de beschikbare 2026-toetstabel loopt tot en met ${euro.format(table.incomes[table.incomes.length-1])}. Voor hogere inkomens kan deze rekentool geen betrouwbare indicatie geven.`;
          return;
        }
        const incomeIndex=table.incomes.findIndex(value=>value>=roundedIncome);
        const selectedInterest=Number(document.querySelector('#interest-rate').value)/100;
        const interestIndex=table.interestThresholds.reduce((selected,threshold,index)=>threshold<=selectedInterest+1e-9?index:selected,-1);
        const termMonths=Number(document.querySelector('#loan-term').value);
        const label=document.querySelector('#energy-label').value;
        if(incomeIndex<0||interestIndex<0) throw new Error('Geen passende tabelwaarde');
        if(!table.energyLabelAllowance||!table.energySavingAllowance||!(label in table.energyLabelAllowance)) throw new Error('Geen energielabel geselecteerd');
        const percentage=table.percentages[incomeIndex][interestIndex];
        const maxMonthlyBeforeCredit=annualIncome/12*percentage;
        const creditLimit=Number(document.querySelector('#credit-limit').value)||0;
        const ownCapital=Number(document.querySelector('#own-capital').value)||0;
        if(!Number.isFinite(ownCapital)||ownCapital<0||ownCapital>100000000){
          feedback.textContent='Vul een geldig bedrag aan eigen vermogen in tussen € 0 en € 100.000.000.';
          return;
        }
        const creditCorrection=creditLimit*0.02;
        const monthlyPayment=Math.max(0,maxMonthlyBeforeCredit-creditCorrection);
        const monthlyRate=selectedInterest/12;
        const annuityFactor=(1-Math.pow(1+monthlyRate,-termMonths))/monthlyRate;
        const incomeBasedLoan=monthlyPayment*annuityFactor;
        const labelAllowance=table.energyLabelAllowance[label];
        const energySavingAllowance=table.energySavingAllowance[label];
        const totalLoan=incomeBasedLoan+labelAllowance+energySavingAllowance;
        const percentageText=new Intl.NumberFormat('nl-NL',{style:'percent',maximumFractionDigits:1}).format(percentage);
        const factorText=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2}).format(annuityFactor);
        document.querySelector('#result-income-equation').textContent=incomeFormula;
        document.querySelector('#result-income').textContent=euro.format(annualIncome);
        document.querySelector('#result-monthly-before-credit-equation').textContent=`${euro.format(annualIncome)} ÷ 12 × ${percentageText} = ${euro.format(maxMonthlyBeforeCredit)} per maand`;
        document.querySelector('#result-monthly-before-credit').textContent=euro.format(maxMonthlyBeforeCredit);
        document.querySelector('#result-credit-equation').textContent=`${euro.format(creditLimit)} × 2% = ${euro.format(creditCorrection)} per maand`;
        document.querySelector('#result-credit-correction').textContent=euro.format(creditCorrection);
        document.querySelector('#result-monthly-equation').textContent=`${euro.format(maxMonthlyBeforeCredit)} − ${euro.format(creditCorrection)} = ${euro.format(monthlyPayment)} per maand (niet lager dan € 0)`;
        document.querySelector('#result-monthly').textContent=euro.format(monthlyPayment);
        document.querySelector('#result-loan-equation').textContent=`${euro.format(monthlyPayment)} per maand × annuïteitenfactor ${factorText} = ${euro.format(incomeBasedLoan)}`;
        document.querySelector('#result-loan').textContent=euro.format(incomeBasedLoan);
        document.querySelector('#result-total-equation').textContent=`${euro.format(incomeBasedLoan)} + ${euro.format(labelAllowance)} extra op basis van energielabel + ${euro.format(energySavingAllowance)} voor energiebesparende maatregelen = ${euro.format(totalLoan)}`;
        document.querySelector('#result-total-loan').textContent=euro.format(totalLoan);
        const totalBudget=totalLoan+ownCapital;
        document.querySelector('#result-budget-equation').textContent=`${euro.format(totalLoan)} indicatieve hypotheek + ${euro.format(ownCapital)} eigen vermogen = ${euro.format(totalBudget)}`;
        document.querySelector('#result-budget').textContent=euro.format(totalBudget);
        document.querySelector('#result-breakdown').textContent=`Voor het financieringslastpercentage is het inkomen naar boven afgerond op ${euro.format(table.incomes[incomeIndex])}. De toetsrente is ${new Intl.NumberFormat('nl-NL',{style:'percent',maximumFractionDigits:1}).format(selectedInterest)} en de gekozen looptijd is ${termMonths/12} jaar.`;
        results.hidden=false;
      }catch(error){
        feedback.textContent=error.message==='Geen energielabel geselecteerd'?'Kies een energielabel om de indicatie te berekenen.':'De rekentool is op dit moment niet beschikbaar. Probeer het later opnieuw.';
      }
    });
  }

  // Box 3-rekentool op basis van het aangeleverde Excelbestand.
  const box3Form=document.querySelector('#box3-calculator-form');
  if(box3Form){
    const euro=new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR',maximumFractionDigits:2});
    const percent=new Intl.NumberFormat('nl-NL',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2});
    const number=id=>Number(document.querySelector('#'+id).value);
    const feedback=document.querySelector('#box3-feedback');
    const results=document.querySelector('#box3-results');
    box3Form.addEventListener('submit',event=>{
      event.preventDefault();
      feedback.textContent='';
      results.hidden=true;
      const capital=number('box3-capital');
      const persons=number('box3-persons');
      const allowance=number('box3-allowance');
      const bankForfait=number('box3-bank-forfait')/100;
      const investmentForfait=number('box3-investment-forfait')/100;
      const taxRate=number('box3-tax-rate')/100;
      const savingsRate=number('box3-savings-rate')/100;
      const investmentRate=number('box3-investment-rate')/100;
      const values=[capital,persons,allowance,bankForfait,investmentForfait,taxRate,savingsRate,investmentRate];
      if(values.some(value=>!Number.isFinite(value))||capital<0||capital>100000000||![1,2].includes(persons)||allowance<0||allowance>100000000||bankForfait<0||bankForfait>1||investmentForfait<0||investmentForfait>1||taxRate<0||taxRate>1||savingsRate<0||savingsRate>1||investmentRate< -1||investmentRate>1){
        feedback.textContent='Controleer je invoer. Vermogen en heffingsvrij vermogen moeten positief zijn; percentages moeten binnen een realistisch bereik liggen.';
        return;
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
      const set=(id,value)=>{document.querySelector('#'+id).textContent=value;};
      set('box3-result-capital',euro.format(capital));
      set('box3-result-taxfree',euro.format(taxFree));
      set('box3-result-taxable',euro.format(taxableBase));
      set('box3-savings-tax',euro.format(savingsTax));
      set('box3-investment-tax',euro.format(investmentTax));
      set('box3-savings-gross',euro.format(savingsGross));
      set('box3-investment-gross',euro.format(investmentGross));
      set('box3-savings-net',euro.format(savingsNet));
      set('box3-investment-net',euro.format(investmentNet));
      set('box3-savings-net-rate',percent.format(savingsNetRate));
      set('box3-investment-net-rate',percent.format(investmentNetRate));
      set('box3-difference',euro.format(Math.abs(difference)));
      set('box3-break-even',percent.format(breakEven));
      const intro=capital===0?'Je hebt € 0 ingevuld. Er is daarom geen netto-opbrengst of Box 3-belasting berekend.':taxableBase===0?'Je vermogen blijft onder het gezamenlijke heffingsvrije vermogen. Op basis van deze invoer betaal je geen Box 3-belasting.':`Over het deel boven het heffingsvrije vermogen wordt in deze berekening Box 3-belasting meegenomen: ${euro.format(savingsTax)} bij sparen en ${euro.format(investmentTax)} bij beleggen.`;
      set('box3-conclusion-intro',intro);
      const comparison=difference>0?`Op basis van het ingevulde verwachte rendement levert beleggen netto ${euro.format(difference)} per jaar meer op dan sparen.`:difference<0?`Op basis van het ingevulde verwachte rendement levert sparen netto ${euro.format(-difference)} per jaar meer op dan beleggen.`:'Sparen en beleggen leveren op basis van de ingevulde aannames netto evenveel op.';
      set('box3-conclusion-comparison',comparison);
      set('box3-conclusion-breakeven',capital===0?'Bij € 0 vermogen is geen break-evenrendement van toepassing.':`Beleggen komt in deze vergelijking op hetzelfde nettoresultaat uit als sparen bij een bruto beleggingsrendement van ${percent.format(breakEven)} per jaar. Boven dat percentage is de berekende netto-opbrengst hoger dan bij sparen; eronder lager.`);
      const warning=investmentRate<investmentForfait&&investmentTax>0?`Let op: het verwachte beleggingsrendement (${percent.format(investmentRate)}) ligt onder het fictieve rendement (${percent.format(investmentForfait)}). Via de tegenbewijsregeling kan mogelijk een lagere belasting gelden dan deze forfaitaire berekening laat zien. Deze tool rekent dat niet door.`:'';
      const warningNode=document.querySelector('#box3-warning');
      warningNode.textContent=warning;
      warningNode.hidden=!warning;
      results.hidden=false;
      results.scrollIntoView({behavior:'smooth',block:'nearest'});
    });
  }

  // Novi: gesprek en chatvenster blijven bewaard bij navigeren tussen pagina's.
  document.querySelectorAll('[data-novi-chat]').forEach(chat=>{
    const messages=chat.querySelector('[data-chat-messages]');
    const form=chat.querySelector('[data-chat-form]');
    const input=chat.querySelector('[data-chat-input]');
    const panel=chat.querySelector('[data-chat-panel]');
    const toggle=chat.querySelector('[data-chat-toggle]');
    const close=chat.querySelector('[data-chat-close]');
    const STORAGE_KEY='novi-chat-session-v2';
    let conversation=[];
    try{
      const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');
      if(Array.isArray(saved)) conversation=saved.filter(item=>item&&['user','bot'].includes(item.kind)&&typeof item.text==='string').slice(-40);
    }catch(error){ conversation=[]; }

    const saveConversation=()=>{
      try{ localStorage.setItem(STORAGE_KEY,JSON.stringify(conversation.slice(-40))); }catch(error){}
    };
    const addMessage=(value,kind,save=true)=>{
      const item=document.createElement('div');
      item.className='novi-message novi-message-'+kind;
      item.textContent=value;
      messages.append(item);
      messages.scrollTop=messages.scrollHeight;
      if(save){ conversation.push({text:value,kind}); conversation=conversation.slice(-40); saveConversation(); }
    };
    const renderConversation=()=>{
      messages.replaceChildren();
      if(!conversation.length){
        addMessage('Hoi! Ik ben Novi. Waar kan ik je mee helpen? Stel gerust een vraag over hypotheken, beleggen, duurzaamheid of onze dienstverlening.','bot');
        return;
      }
      conversation.forEach(message=>addMessage(message.text,message.kind,false));
      messages.scrollTop=messages.scrollHeight;
    };
    const setOpen=open=>{
      panel.hidden=!open;
      toggle.setAttribute('aria-expanded',String(open));
      try{ localStorage.setItem('novi-chat-open',open?'1':'0'); }catch(error){}
      if(open) input.focus();
    };
    toggle.addEventListener('click',()=>setOpen(panel.hidden));
    close.addEventListener('click',()=>setOpen(false));

    const topicOf=text=>{
      const q=text.toLowerCase();
      if(/hypotheek|lenen|leencapaciteit|eigen vermogen|woning/.test(q)) return 'hypotheek';
      if(/beleg|aandeel|obligatie|rendement|risico|verlies/.test(q)) return 'beleggen';
      if(/duurzaam|energie|energielabel/.test(q)) return 'duurzaamheid';
      if(/kosten|tarief|prijs/.test(q)) return 'tarieven';
      if(/contact|afspraak|gesprek|mail|telefoon/.test(q)) return 'contact';
      return '';
    };
    const answer=question=>{
      const q=question.toLowerCase();
      const previousUser=conversation.filter(item=>item.kind==='user');
      const previousTopic=previousUser.length>1?topicOf(previousUser[previousUser.length-2].text):'';
      const followUp=/^(waarom|hoezo|hoe dan|wat bedoel je|vertel meer|kun je dat uitleggen|en dan|en als dat|wat als|dus|ok[eé]?|ja|nee|duidelijk)[?!., ]*$/i.test(question.trim());
      if(followUp&&previousTopic==='beleggen') return 'Ik doelde op de risico’s van beleggen: je inleg is niet gegarandeerd. De waarde kan schommelen en je kunt verlies maken. Door je beleggingen te spreiden en een lange horizon te hanteren kun je risico’s beheersen, maar niet uitsluiten. Welk onderdeel wil je verder uitdiepen?';
      if(followUp&&previousTopic==='hypotheek') return 'Ik bedoelde dat je leencapaciteit afhangt van meerdere factoren, zoals inkomen, rente, looptijd en financiële verplichtingen. Ook eigen geld kan invloed hebben op het totale budget voor een woning. Wil je meer weten over de berekening of over eigen vermogen?';
      if(followUp&&previousTopic==='duurzaamheid') return 'Ik bedoelde dat verduurzaming, bijvoorbeeld isolatie of zonnepanelen, gevolgen kan hebben voor je woonlasten en soms voor de financieringsmogelijkheden. De precieze mogelijkheden hangen af van je situatie en de actuele regels.';
      if(followUp&&previousTopic==='tarieven') return 'Ik bedoelde dat de kosten afhangen van welke dienstverlening je nodig hebt. Op de pagina Tarieven staat het overzicht; in een kennismaking kunnen we uitleggen wat bij jouw vraag past.';
      if(followUp&&previousTopic==='contact') return 'Je kunt ons bereiken via contact@novifuturefinance.info of via het contactformulier. We zijn gevestigd in Den Haag.';
      if(/risico|verlies|veilig/.test(q)) return 'Beleggen brengt risico’s met zich mee. Je kunt (een deel van) je inleg verliezen. Verdiep je in spreiding, kosten en je risicoprofiel en beleg alleen met geld dat je langere tijd kunt missen. Wil je weten hoe je risico’s kunt spreiden?';
      if(/begin|start|hoe werkt|beleggen/.test(q)) return 'Beleggen betekent dat je geld investeert, bijvoorbeeld in aandelen of obligaties, met als doel op lange termijn vermogen op te bouwen. De waarde kan stijgen én dalen. Novi geeft algemene informatie; bekijk ook onze pagina Beleggen. Heb je al een bepaald doel of wil je eerst de basis begrijpen?';
      if(/hypotheek|lenen|leencapaciteit|eigen vermogen|woning/.test(q)) return 'Op onze hypotheekpagina vind je informatie en een indicatieve rekentool voor je leencapaciteit. De uitkomst is geen bindend hypotheekadvies. De berekening hangt onder meer af van inkomen, rente, verplichtingen en eigen vermogen. Gaat je vraag over de rekentool of over het kopen van een woning?';
      if(/kosten|tarief|prijs/.test(q)) return 'Onze tarieven en de bijbehorende dienstverlening vind je op de pagina Tarieven. In een oriënterend gesprek kunnen we toelichten welke dienstverlening bij je vraag past. Zoek je de kosten voor hypotheekadvies of beleggingsadvies?';
      if(/contact|afspraak|gesprek|mail|telefoon/.test(q)) return 'Je kunt contact opnemen via contact@novifuturefinance.info of via onze contactpagina. Novi Future Finance is gevestigd in Den Haag. Waarmee kunnen we je helpen?';
      if(/duurzaam|energie|energielabel/.test(q)) return 'Bij duurzaam wonen kunnen energielabels en energiebesparende maatregelen invloed hebben op financieringsmogelijkheden. Bekijk onze pagina Duurzaamheid voor meer informatie. Wil je meer weten over energielabels of verduurzamen?';
      if(/hallo|hoi|goedemorgen|goedemiddag|goedenavond/.test(q)) return 'Hoi! Leuk dat je er bent. Waar ben je benieuwd naar: hypotheken, beleggen, duurzaamheid of onze dienstverlening?';
      return 'Bedankt voor je vraag! Ik kan je op dit moment vooral helpen met algemene informatie over hypotheken, beleggen, duurzaamheid, tarieven en contact. Kun je iets meer vertellen of aangeven op welk onderwerp je vraag betrekking heeft? Je kunt ook mailen naar contact@novifuturefinance.info. Ik geef geen persoonlijk of bindend financieel advies.';
    };

    renderConversation();
    try{ if(localStorage.getItem('novi-chat-open')==='1') setOpen(true); }catch(error){}
    form.addEventListener('submit',event=>{
      event.preventDefault();
      const question=input.value.trim();
      if(!question) return;
      addMessage(question,'user');
      input.value='';
      addMessage(answer(question),'bot');
    });
  });

  // Op de openbare GitHub Pages-demo betekent uitloggen: het intranet verlaten.
  const intranetLogout=document.querySelector('#intranet-logout');
  if(intranetLogout){
    intranetLogout.addEventListener('click',()=>{
      window.location.assign('index.html');
    });
  }

  // Contactformulier: opent een ingevulde e-mail in het eigen e-mailprogramma.
  const contactForm=document.querySelector('#contact-form');
  if(contactForm){
    contactForm.addEventListener('submit',event=>{
      event.preventDefault();
      if(!contactForm.reportValidity()) return;
      const name=document.querySelector('#name').value.trim();
      const email=document.querySelector('#email').value.trim();
      const message=document.querySelector('#message').value.trim();
      const subject=encodeURIComponent('Bericht via de website - '+name);
      const body=encodeURIComponent('Naam: '+name+'\nE-mailadres: '+email+'\n\nBericht:\n'+message);
      window.location.href='mailto:contact@novifuturefinance.info?subject='+subject+'&body='+body;
    });
  }

});
