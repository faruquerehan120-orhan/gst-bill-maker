/* Kaaj Tools - Round 4: bill extras.
   Adds: logo watermark on the bill, bank details, PAN (shop + customer), vendor ID, and more units. */
(function () {
  function $(id) { return document.getElementById(id); }
  var INPUT_CLASS = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none';
  var LABEL_CLASS = 'block text-xs font-semibold text-slate-600 mb-1';
  var PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  var IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

  // ---------- 1) More units ----------
  var EXTRA_UNITS = [['sqft', 'Square Feet (sqft)'], ['sqm', 'Square Meter (sqm)'], ['rft', 'Running Feet (rft)'],
                     ['set', 'Set'], ['pair', 'Pair'], ['bag', 'Bag'], ['roll', 'Roll']];
  function addUnits() {
    var sel = $('itemUnitInput');
    if (!sel) return;
    EXTRA_UNITS.forEach(function (u) {
      var exists = Array.prototype.some.call(sel.options, function (o) { return o.value === u[0]; });
      if (!exists) {
        var o = document.createElement('option');
        o.value = u[0];
        o.textContent = u[1];
        sel.appendChild(o);
      }
    });
  }

  // ---------- 2) New input boxes ----------
  var FIELDS = [
    { id: 'bizPanInput', key: 'bizPan', label: 'Your PAN (Optional)', ph: 'e.g. ABCDE1234F', max: 10, upper: true },
    { id: 'bizVendorInput', key: 'bizVendorId', label: 'Vendor / Supplier ID (Optional)', ph: 'ID given by your customer', max: 30 },
    { id: 'bankHolderInput', key: 'bankHolder', label: 'Account Holder Name', ph: 'Name as in the bank', max: 60 },
    { id: 'bankNameInput', key: 'bankName', label: 'Bank Name', ph: 'e.g. State Bank of India', max: 60 },
    { id: 'bankAccInput', key: 'bankAcc', label: 'Account Number', ph: 'Digits only', max: 20, digits: true, mode: 'numeric' },
    { id: 'bankIfscInput', key: 'bankIfsc', label: 'IFSC Code', ph: 'e.g. SBIN0001234', max: 11, upper: true },
    { id: 'bankBranchInput', key: 'bankBranch', label: 'Branch (Optional)', ph: 'e.g. Salt Lake', max: 60 }
  ];
  var CUST_FIELD = { id: 'custPanInput', key: 'custPan', label: 'Customer PAN (Optional)', ph: 'e.g. ABCDE1234F', max: 10, upper: true };

  function fieldHtml(f) {
    return '<div><label class="' + LABEL_CLASS + '">' + f.label + '</label>' +
      '<input type="text" id="' + f.id + '" maxlength="' + f.max + '" placeholder="' + f.ph + '"' +
      (f.mode ? ' inputmode="' + f.mode + '"' : '') + ' autocomplete="off" class="' + INPUT_CLASS + (f.upper ? ' uppercase' : '') + '" /></div>';
  }
  function normalize(f, v) {
    v = String(v || '').trim();
    if (f.digits) v = v.replace(/\D/g, '');
    if (f.upper) v = v.toUpperCase();
    return v;
  }
  function wire(f) {
    var el = $(f.id);
    if (!el) return;
    el.addEventListener('input', function () {
      appState[f.key] = normalize(f, this.value);
      saveState();
      renderAll();
    });
  }

  function injectUi() {
    addUnits();

    var upi = $('bizUpiInput');
    if (upi && !$('bizExtras')) {
      var box = document.createElement('div');
      box.id = 'bizExtras';
      box.className = 'sm:col-span-3 border-t border-slate-200 pt-3 mt-1';
      box.innerHTML = '<div class="text-xs font-bold text-slate-700">Tax &amp; Bank Details (optional, printed on the bill)</div>' +
        '<div class="text-[11px] text-slate-500 mb-2">Saved only on this device. Fill only what you want to show on your bills.</div>' +
        '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' + FIELDS.map(fieldHtml).join('') + '</div>';
      upi.parentElement.parentElement.appendChild(box);
      FIELDS.forEach(wire);
    }

    var cg = $('custGstinInput');
    var anchor = cg ? cg.parentElement : ($('custAddressInput') ? $('custAddressInput').parentElement : null);
    if (anchor && !$(CUST_FIELD.id)) {
      var d = document.createElement('div');
      d.innerHTML = fieldHtml(CUST_FIELD);
      anchor.insertAdjacentElement('afterend', d.firstChild);
      wire(CUST_FIELD);
    }

    var logoIn = $('logoFileInput');
    if (logoIn && !$('logoWmToggle')) {
      var row = document.createElement('label');
      row.className = 'flex items-center gap-2 text-xs font-semibold text-slate-700 mt-2';
      row.innerHTML = '<input type="checkbox" id="logoWmToggle" class="w-4 h-4" checked /> Show my logo as a faint watermark on the bill';
      logoIn.parentElement.parentElement.appendChild(row);
      $('logoWmToggle').addEventListener('change', function () {
        appState.logoWm = this.checked;
        saveState();
        renderAll();
      });
    }
  }

  // ---------- keep the boxes filled when the app reloads the form ----------
  var origPopulate = window.populateFormFromState;
  window.populateFormFromState = function () {
    if (typeof origPopulate === 'function') origPopulate.apply(this, arguments);
    FIELDS.concat([CUST_FIELD]).forEach(function (f) { if ($(f.id)) $(f.id).value = appState[f.key] || ''; });
    if ($('logoWmToggle')) $('logoWmToggle').checked = appState.logoWm !== false;
  };

  // ---------- the bill paper ----------
  function mark(id, ok) {
    var el = $(id);
    if (!el) return;
    el.style.borderColor = ok ? '' : '#dc2626';
  }

  function line(label, value) {
    var d = document.createElement('div');
    var s = document.createElement('span');
    s.className = 'font-semibold';
    s.textContent = label + ': ';
    d.appendChild(s);
    d.appendChild(document.createTextNode(value));
    return d;
  }

  function enhance() {
    var host = $('printableArea');

    // shop PAN + vendor ID under the GSTIN line
    var gl = $('prevBizGstinLine'), pl = $('prevBizPanLine');
    if (!pl && gl) {
      pl = document.createElement('p');
      pl.id = 'prevBizPanLine';
      pl.className = 'text-xs font-bold text-slate-700 mt-1';
      gl.insertAdjacentElement('afterend', pl);
    }
    if (pl) {
      var parts = [];
      if (appState.bizPan) parts.push('PAN: ' + appState.bizPan);
      if (appState.bizVendorId) parts.push('Vendor ID: ' + appState.bizVendorId);
      pl.textContent = parts.join('  \u2022  ');
      pl.style.display = parts.length ? '' : 'none';
    }

    // customer PAN under the customer details
    var cp = $('prevCustPan');
    var after = $('prevCustGstin') || $('prevCustAddress');
    if (!cp && after) {
      cp = document.createElement('div');
      cp.id = 'prevCustPan';
      cp.className = 'text-slate-600 font-semibold';
      after.insertAdjacentElement('afterend', cp);
    }
    if (cp) cp.textContent = appState.custPan ? 'PAN: ' + appState.custPan : '';

    // bank details box (bottom left, next to the signature)
    var ex = $('gstExtras');
    if (ex && ex.children[1]) {
      var rowEl = ex.children[1];
      var bb = $('bankBox');
      if (!bb) {
        bb = document.createElement('div');
        bb.id = 'bankBox';
        bb.className = 'bank-box text-xs text-left';
        rowEl.insertBefore(bb, rowEl.firstChild);
      }
      while (bb.firstChild) bb.removeChild(bb.firstChild);
      var rows = [['A/C Name', appState.bankHolder], ['Bank', appState.bankName], ['A/C No', appState.bankAcc],
                  ['IFSC', appState.bankIfsc], ['Branch', appState.bankBranch]].filter(function (r) { return r[1]; });
      if (rows.length) {
        var head = document.createElement('div');
        head.className = 'font-bold text-slate-500 uppercase tracking-wider mb-1';
        head.textContent = 'Bank Details';
        bb.appendChild(head);
        rows.forEach(function (r) { bb.appendChild(line(r[0], r[1])); });
        bb.style.display = '';
        rowEl.style.justifyContent = 'space-between';
        rowEl.style.alignItems = 'flex-end';
        rowEl.style.gap = '16px';
      } else {
        bb.style.display = 'none';
        rowEl.style.justifyContent = '';
        rowEl.style.alignItems = '';
        rowEl.style.gap = '';
      }
    }

    // logo watermark behind the bill
    var wm = $('logoWatermark');
    var show = !!(host && appState.bizLogoImg && appState.logoWm !== false);
    if (show) {
      if (!wm) {
        wm = document.createElement('div');
        wm.id = 'logoWatermark';
        wm.setAttribute('aria-hidden', 'true');
        wm.style.cssText = 'position:absolute;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden';
        var im = document.createElement('img');
        im.alt = '';
        im.style.cssText = 'max-width:60%;max-height:60%;opacity:0.1;filter:grayscale(1);mix-blend-mode:multiply';
        wm.appendChild(im);
        host.insertBefore(wm, host.firstChild);
      }
      var img = wm.firstChild;
      if (img._src !== appState.bizLogoImg) { img._src = appState.bizLogoImg; img.src = appState.bizLogoImg; }
    } else if (wm) {
      wm.remove();
    }

    // format hints
    mark('bizPanInput', !appState.bizPan || PAN_RE.test(appState.bizPan));
    mark('custPanInput', !appState.custPan || PAN_RE.test(appState.custPan));
    mark('bankIfscInput', !appState.bankIfsc || IFSC_RE.test(appState.bankIfsc));
    mark('bankAccInput', !appState.bankAcc || (appState.bankAcc.length >= 8 && appState.bankAcc.length <= 18));

    // keep the customer PAN with the saved copy of this bill
    var list = appState.savedBills || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.invNumber === appState.invNumber && b.snapshot && (b.snapshot.custPan || '') !== (appState.custPan || '')) {
        b.snapshot.custPan = appState.custPan || '';
        saveState();
      }
      if (b.invNumber === appState.invNumber) break;
    }
  }

  var origRender = window.renderAll;
  window.renderAll = function () {
    if (typeof origRender === 'function') origRender.apply(this, arguments);
    try { enhance(); } catch (err) { console.warn('Bill extras:', err); }
  };

  // New Bill: forget the previous customer's PAN
  var origNew = window.startNewBill;
  if (typeof origNew === 'function') {
    window.startNewBill = function () {
      var before = appState.invNumber;
      var panBefore = appState.custPan || '';
      origNew.apply(this, arguments);
      if (appState.invNumber !== before) {
        var rec = (appState.savedBills || []).filter(function (b) { return b.invNumber === before; })[0];
        if (rec && rec.snapshot) rec.snapshot.custPan = panBefore;
        appState.custPan = '';
        populateFormFromState();
        saveState();
        renderAll();
      }
    };
  }

  // Opening an old bill brings back its customer PAN
  var origOpen = window.openSavedBill;
  if (typeof origOpen === 'function') {
    window.openSavedBill = function (idx) {
      var b = (appState.savedBills || [])[idx];
      appState.custPan = (b && b.snapshot && b.snapshot.custPan) || '';
      origOpen.apply(this, arguments);
      appState.custPan = (b && b.snapshot && b.snapshot.custPan) || '';
      populateFormFromState();
      saveState();
      renderAll();
    };
  }

  // "Clear to Blank" also clears the bank and PAN details
  var origClear = window.clearBusinessHeader;
  if (typeof origClear === 'function') {
    window.clearBusinessHeader = function () {
      origClear.apply(this, arguments);
      FIELDS.forEach(function (f) { appState[f.key] = ''; });
      populateFormFromState();
      saveState();
      renderAll();
    };
  }

  // small style rules
  var st = document.createElement('style');
  st.id = 'billExtrasCss';
  st.textContent =
    '@media screen{#printableArea{position:relative}}' +
    '.bank-box{max-width:58%;line-height:1.55}' +
    'body.thermal-mode #logoWatermark{display:none !important}' +
    'body.thermal-mode #gstExtras > div:nth-child(2){flex-direction:column !important;align-items:flex-start !important}' +
    'body.thermal-mode .bank-box{max-width:100%;margin-bottom:12px}';
  document.head.appendChild(st);

  injectUi();
  try { populateFormFromState(); renderAll(); } catch (err) { console.warn('Bill extras start:', err); }
})();
