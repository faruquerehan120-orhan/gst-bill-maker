/* Kaaj Tools - GST rates update (GST 2.0, effective 22 September 2025).
   The 12% and 28% slabs were removed. Main rates are now 0%, 5%, 18% and 40%.
   Adds: updated rate list (+ "Other rate" box), corrected rates on the built-in items, and a reminder to verify rates. */
(function () {
  function $(id) { return document.getElementById(id); }

  // ---------- 1) Corrected rates on built-in items (only items that were at 12% or 28%) ----------
  try {
    var FIXES = {
      'Pure Cow Ghee': 5, 'Amul Butter (100g)': 5, 'Cold Drink Bottle (750ml)': 40,
      'Portland Cement Bag (50 kg)': 18, '9W LED Bulb (2 Year Warranty)': 18, '20W LED Tube Light Batten': 18,
      'Denim Jeans Trouser': 5, 'General Medicine / Pharmacy Strip': 5
    };
    BUILTIN_CATALOG.forEach(function (it) { if (Object.prototype.hasOwnProperty.call(FIXES, it.name)) it.gst = FIXES[it.name]; });
  } catch (e) {}

  // ---------- 2) Updated rate list ----------
  function rebuildRates() {
    var sel = $('itemGstInput');
    if (!sel || $('gstRatesDone')) return;
    var keep = sel.value;
    sel.innerHTML = '';
    [['0', '0% (No GST)'], ['5', '5% GST'], ['18', '18% GST'], ['40', '40% GST (luxury / sin goods)'],
     ['other', 'Other rate...'], ['12', '12% (old rate, before 22-Sep-2025)'], ['28', '28% (old rate, before 22-Sep-2025)']]
      .forEach(function (r) {
        var o = document.createElement('option');
        o.value = r[0];
        o.textContent = r[1];
        sel.appendChild(o);
      });
    sel.value = ['0', '5', '18', '40', '12', '28'].indexOf(keep) > -1 ? keep : '18';

    var wrap = sel.parentElement;
    var box = document.createElement('div');
    box.id = 'gstRatesDone';
    box.innerHTML = '<input type="number" id="itemGstCustom" min="0" max="100" step="any" placeholder="Rate % e.g. 3" class="w-full mt-1 border border-slate-300 rounded-lg px-2.5 py-2 text-sm bg-white font-semibold focus:ring-2 focus:ring-blue-600 focus:outline-none" style="display:none" />';
    wrap.appendChild(box);
    sel.addEventListener('change', function () {
      $('itemGstCustom').style.display = sel.value === 'other' ? '' : 'none';
    });

    var note = document.createElement('div');
    note.className = 'sm:col-span-12 text-[11px] text-amber-700';
    note.textContent = 'Built-in rates are only suggestions. GST rates changed on 22 Sep 2025 (12% and 28% were removed). Please confirm the correct rate and HSN code for your product.';
    var addBtnRow = document.querySelector('button[onclick="addItemFromForm()"]');
    if (addBtnRow && addBtnRow.parentElement && addBtnRow.parentElement.parentElement) {
      addBtnRow.parentElement.parentElement.insertBefore(note, addBtnRow.parentElement);
    }
  }

  // ---------- 3) "Other rate" is used when adding the item ----------
  var origAdd = window.addItemFromForm;
  window.addItemFromForm = function () {
    var sel = $('itemGstInput');
    if (sel && sel.value === 'other') {
      var v = parseFloat(($('itemGstCustom') || {}).value);
      if (!(v >= 0 && v <= 100)) { alert('Please type the GST rate between 0 and 100.'); return; }
      var tmp = document.createElement('option');
      tmp.value = String(v);
      tmp.textContent = v + '%';
      sel.appendChild(tmp);
      sel.value = tmp.value;
      try {
        origAdd.apply(this, arguments);
      } finally {
        sel.removeChild(tmp);
        sel.value = '18';
        $('itemGstCustom').value = '';
        $('itemGstCustom').style.display = 'none';
      }
      return;
    }
    return origAdd.apply(this, arguments);
  };

  rebuildRates();
  try { if (typeof renderCatalogChips === 'function') renderCatalogChips(($('itemNameInput') || {}).value || ''); } catch (e) {}
})();
