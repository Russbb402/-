/* Data model and rendering logic for the dashboard */
(function(){
  const vendors = ["海康","大华","电信"];
  const eventTypes = ["离岗检测事件","特殊车辆检测","内部人员告警"];
  const cities = [
    "广州","深圳","佛山","东莞","中山","珠海","惠州","江门","肇庆","汕头",
    "揭阳","潮州","阳江","湛江","茂名","清远","韶关","河源","梅州","汕尾"
  ];

  // Generate deterministic mock data per month/city/vendor/event
  function seedRandom(seed){
    let x = Math.sin(seed) * 10000;
    return () => { x = Math.sin(x) * 10000; return x - Math.floor(x); };
  }
  function buildDataset(month){
    const rand = seedRandom(Number(month.replace(/\D/g,'')) || 202501);
    const rows = [];
    cities.forEach((city, ci)=>{
      vendors.forEach((vendor, vi)=>{
        eventTypes.forEach((etype, ei)=>{
          const base = 0.93 + rand()*0.08 + (vi===0?0.02:vi===2?-0.005:0); // slight vendor flavor
          const accuracy = Math.min(0.999, Math.max(0.85, base));
          const total = 50 + Math.floor(rand()*250);
          rows.push({ month, city, vendor, eventType: etype, total, accuracy });
        });
      });
    });
    return rows;
  }

  // State
  const state = {
    month: new Date().toISOString().slice(0,7),
    selectedCities: new Set(),
    selectedVendors: new Set(vendors),
    selectedEvents: new Set(eventTypes),
    data: []
  };

  // Elements
  const monthPicker = document.getElementById('monthPicker');
  const citySelect = document.getElementById('citySelect');
  const vendorSelect = document.getElementById('vendorSelect');
  const eventSelect = document.getElementById('eventSelect');
  const applyBtn = document.getElementById('applyBtn');
  const resetBtn = document.getElementById('resetBtn');

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiAvgAcc = document.getElementById('kpiAvgAcc');
  const kpiMinAcc = document.getElementById('kpiMinAcc');
  const kpiMaxAcc = document.getElementById('kpiMaxAcc');
  const tableBody = document.querySelector('#resultTable tbody');

  // Init controls
  function initControls(){
    monthPicker.value = state.month;
    cities.forEach(c=> citySelect.append(new Option(c,c)));
    vendors.forEach(v=> vendorSelect.append(new Option(v,v)));
    eventTypes.forEach(e=> eventSelect.append(new Option(e,e)));
    // defaults
    [...vendorSelect.options].forEach(o=> o.selected = true);
    [...eventSelect.options].forEach(o=> o.selected = true);
  }

  function formatPercent(n){
    return (n*100).toFixed(2) + '%';
  }
  function classify(n){
    if(n >= 0.98) return 'good';
    if(n >= 0.95) return 'ok';
    return 'warn';
  }

  function applyFilters(){
    state.month = monthPicker.value || state.month;
    state.selectedCities = new Set([...citySelect.selectedOptions].map(o=>o.value));
    if(state.selectedCities.size === 0){
      // If none selected, treat as all for convenience
      cities.forEach(c=> state.selectedCities.add(c));
    }
    state.selectedVendors = new Set([...vendorSelect.selectedOptions].map(o=>o.value));
    state.selectedEvents = new Set([...eventSelect.selectedOptions].map(o=>o.value));
    render();
  }
  function resetFilters(){
    citySelect.selectedIndex = -1;
    [...vendorSelect.options].forEach(o=> o.selected = true);
    [...eventSelect.options].forEach(o=> o.selected = true);
    state.selectedCities = new Set(cities);
    state.selectedVendors = new Set(vendors);
    state.selectedEvents = new Set(eventTypes);
    render();
  }

  function computeAggregations(filtered){
    // For each event type x vendor, compute accuracy mean weighted by total
    const key = (vendor, eventType)=> vendor + '|' + eventType;
    const map = new Map();
    let grandTotal = 0;
    let weightedAccSum = 0;
    filtered.forEach(r=>{
      grandTotal += r.total;
      weightedAccSum += r.accuracy * r.total;
      const k = key(r.vendor, r.eventType);
      const cur = map.get(k) || { total:0, accWeighted:0 };
      cur.total += r.total;
      cur.accWeighted += r.accuracy * r.total;
      map.set(k, cur);
    });

    const table = eventTypes.map(et=>{
      const row = { eventType: et };
      vendors.forEach(v=>{
        const cur = map.get(key(v,et));
        row[v] = cur ? (cur.accWeighted/cur.total) : null;
      });
      return row;
    });

    const accs = [...map.values()].map(v=> v.accWeighted / v.total);
    const avg = grandTotal > 0 ? weightedAccSum / grandTotal : 0;
    const min = accs.length ? Math.min(...accs) : 0;
    const max = accs.length ? Math.max(...accs) : 0;
    return { table, grandTotal, avg, min, max };
  }

  function renderKPIs(agg){
    kpiTotal.textContent = agg.grandTotal.toLocaleString('zh-CN');
    kpiAvgAcc.textContent = formatPercent(agg.avg);
    kpiMinAcc.textContent = formatPercent(agg.min);
    kpiMaxAcc.textContent = formatPercent(agg.max);
  }

  function renderTable(table){
    tableBody.innerHTML = '';
    table.forEach(row=>{
      const tr = document.createElement('tr');
      const th = document.createElement('th');
      th.textContent = row.eventType;
      tr.appendChild(th);
      vendors.forEach(v=>{
        const td = document.createElement('td');
        const value = row[v];
        if(value == null){
          td.textContent = '-';
        } else {
          const span = document.createElement('span');
          span.className = 'cell ' + classify(value);
          span.innerHTML = `<span class="pill">${formatPercent(value)}</span>`;
          td.appendChild(span);
        }
        tr.appendChild(td);
      });
      tableBody.appendChild(tr);
    });
  }

  function render(){
    // rebuild dataset for selected month if needed
    state.data = buildDataset(state.month);
    const filtered = state.data.filter(r =>
      state.selectedVendors.has(r.vendor) &&
      state.selectedEvents.has(r.eventType) &&
      (state.selectedCities.size===0 || state.selectedCities.has(r.city))
    );
    const agg = computeAggregations(filtered);
    renderKPIs(agg);
    renderTable(agg.table);
  }

  // Wire events
  applyBtn.addEventListener('click', applyFilters);
  resetBtn.addEventListener('click', resetFilters);

  // boot
  initControls();
  resetFilters();
})();

