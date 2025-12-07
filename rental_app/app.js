// --- Работа с localStorage ---
function getData(key){ return JSON.parse(localStorage.getItem(key)||'[]'); }
function saveData(key,data){ localStorage.setItem(key,JSON.stringify(data)); }

// --- Главная функция переключения форм ---
function showForm(form){
  const container = document.getElementById('formsContainer');
  container.innerHTML = '';
  if(form==='addType'){
    container.innerHTML = `
      <h2>Добавить тип</h2>
      <input placeholder="Название" id="typeName" class="form-control mb-2">
      <textarea placeholder="Описание" id="typeDesc" class="form-control mb-2"></textarea>
      <button class="btn btn-primary" onclick="submitType()">Сохранить</button>
      <div id="msgType" class="mt-2"></div>
    `;
  }
  if(form==='addEquip'){
    const types = getData('types');
    let options = `<option value="">Без типа</option>`;
    types.forEach(t=>options+=`<option value="${t.id}">${t.name}</option>`);
    container.innerHTML = `
      <h2>Добавить оборудование</h2>
      <select id="equipType" class="form-select mb-2">${options}</select>
      <input placeholder="Модель" id="equipModel" class="form-control mb-2">
      <input placeholder="Инв. номер" id="equipInv" class="form-control mb-2">
      <input placeholder="Цена аренды" id="equipPrice" type="number" class="form-control mb-2">
      <select id="equipCond" class="form-select mb-2">
        <option>Новое</option><option>Хорошее</option><option>С лёгкими следами</option><option>Повреждено</option><option>Неисправно</option>
      </select>
      <input placeholder="Примечание" id="equipNotes" class="form-control mb-2">
      <button class="btn btn-primary" onclick="submitEquip()">Сохранить</button>
      <div id="msgEquip" class="mt-2"></div>
    `;
  }
  if(form==='addClient'){
    container.innerHTML = `
      <h2>Добавить клиента</h2>
      <input placeholder="ФИО" id="clientName" class="form-control mb-2">
      <input placeholder="Телефон/Email" id="clientPhone" class="form-control mb-2">
      <input placeholder="Адрес" id="clientAddr" class="form-control mb-2">
      <input placeholder="Номер договора" id="clientContract" class="form-control mb-2">
      <button class="btn btn-primary" onclick="submitClient()">Сохранить</button>
      <div id="msgClient" class="mt-2"></div>
    `;
  }
  if(form==='createRental'){
    container.innerHTML = `
      <h2>Создать аренду</h2>
      <select id="rentalClient" class="form-select mb-2">
        ${getData('clients').map(c=>`<option value="${c.id}">${c.full_name}</option>`).join('')}
      </select>
      <input type="date" id="rentDate" class="form-control mb-2">
      <input type="date" id="plannedReturn" class="form-control mb-2">
      <textarea placeholder="ID оборудования через запятую" id="rentalItems" class="form-control mb-2"></textarea>
      <button class="btn btn-primary" onclick="submitRental()">Создать</button>
      <div id="msgRental" class="mt-2"></div>
    `;
  }
  if(form==='returnRental'){
    container.innerHTML = `
      <h2>Оформить возврат</h2>
      <input placeholder="ID аренды" id="returnId" class="form-control mb-2">
      <button class="btn btn-primary" onclick="submitReturn()">Загрузить</button>
      <div id="returnForm"></div>
      <div id="msgReturn" class="mt-2"></div>
    `;
  }
  if(form==='overdue'){
    const rentals = getData('rentals');
    const today = new Date().toISOString().slice(0,10);
    let list = rentals.filter(r=>r.planned_return_date<today && !r.actual_return_date);
    container.innerHTML = `<h2>Просроченные аренды</h2>` +
      (list.length ? list.map(r=>`<div class="border-box">ID: ${r.id}, Клиент: ${getData('clients').find(c=>c.id==r.client_id)?.full_name||''}, План возврата: ${r.planned_return_date}</div>`).join('') : '<p>Нет просрочек</p>');
  }
}

// --- Функции submit ---
function submitType(){
  const name = document.getElementById('typeName').value.trim();
  const desc = document.getElementById('typeDesc').value.trim();
  if(!name){ alert('Введите название'); return; }
  let types = getData('types');
  if(types.find(t=>t.name===name)){ document.getElementById('msgType').innerText='Такой тип уже есть'; return; }
  const id = Date.now();
  types.push({id,name,description:desc});
  saveData('types',types);
  document.getElementById('msgType').innerText='Сохранено';
  showForm('addType');
}

function submitEquip(){
  const type_id = document.getElementById('equipType').value || null;
  const model = document.getElementById('equipModel').value.trim();
  const inv = document.getElementById('equipInv').value.trim();
  const price = parseFloat(document.getElementById('equipPrice').value) || 0;
  const cond = document.getElementById('equipCond').value;
  const notes = document.getElementById('equipNotes').value.trim();
  if(!inv){ alert('Введите инв. номер'); return; }
  let eqs = getData('equipment');
  if(eqs.find(e=>e.inventory_number===inv)){ document.getElementById('msgEquip').innerText='Такой инв. номер уже есть'; return; }
  const id = Date.now();
  eqs.push({id,type_id,model,inventory_number:inv,rent_price:price,current_condition:cond,notes:notes,status:'available'});
  saveData('equipment',eqs);
  document.getElementById('msgEquip').innerText='Сохранено';
  showForm('addEquip');
}

function submitClient(){
  const name = document.getElementById('clientName').value.trim();
  const phone = document.getElementById('clientPhone').value.trim();
  const addr = document.getElementById('clientAddr').value.trim();
  const contract = document.getElementById('clientContract').value.trim();
  if(!name){ alert('Введите ФИО'); return; }
  const clients = getData('clients');
  const id = Date.now();
  clients.push({id,full_name:name,phone_or_email:phone,address:addr,contract_number:contract});
  saveData('clients',clients);
  document.getElementById('msgClient').innerText='Сохранено';
  showForm('addClient');
}

function submitRental(){
  const client_id = document.getElementById('rentalClient').value;
  const rent_date = document.getElementById('rentDate').value;
  const planned_return_date = document.getElementById('plannedReturn').value;
  const items = document.getElementById('rentalItems').value.split(',').map(x=>x.trim()).filter(x=>x);
  if(!client_id || !rent_date || !planned_return_date || !items.length){ alert('Заполните все поля'); return; }
  const equipment = getData('equipment');
  const rentals = getData('rentals');
  const rental_id = Date.now();
  rentals.push({id:rental_id,client_id,rent_date,planned_return_date,items,actual_return_date:null});
  items.forEach(i=>{
    const eq = equipment.find(e=>e.id==i||e.inventory_number==i);
    if(eq){ eq.status='rented'; }
  });
  saveData('equipment',equipment);
  saveData('rentals',rentals);
  document.getElementById('msgRental').innerText='Аренда создана';
}

function submitReturn(){
  const rental_id = document.getElementById('returnId').value.trim();
  const rentals = getData('rentals');
  const rental = rentals.find(r=>r.id==rental_id||r.id==parseInt(rental_id));
  if(!rental){ document.getElementById('msgReturn').innerText='Аренда не найдена'; return; }
  const equipment = getData('equipment');
  rental.items.forEach(i=>{
    const eq = equipment.find(e=>e.id==i||e.inventory_number==i);
    if(eq){ eq.status='available'; eq.current_condition='Хорошее'; }
  });
  rental.actual_return_date = new Date().toISOString().slice(0,10);
  saveData('rentals',rentals);
  saveData('equipment',equipment);
  document.getElementById('msgReturn').innerText='Возврат оформлен';
}