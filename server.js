// server.js
const express = require('express');
const bodyParser = require('body-parser');
const db = require('./db');
const path = require('path');

const app = express();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Базовые утилиты для работы с БД
function run(sql, params=[]) {
  return new Promise((res, rej) => db.run(sql, params, function(err) {
    if (err) return rej(err);
    res(this);
  }));
}
function all(sql, params=[]) {
  return new Promise((res, rej) => db.all(sql, params, (err, rows) => err ? rej(err) : res(rows)));
}
function get(sql, params=[]) {
  return new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row)));
}

// --- API Типы оборудования
app.post('/api/types', async (req, res) => {
  try {
    const { name, description } = req.body;
    const r = await run('INSERT INTO equipment_types (name, description) VALUES (?, ?)', [name, description]);
    res.json({ id: r.lastID });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/types', async (req, res) => {
  try {
    const types = await all('SELECT id, name FROM equipment_types');
    res.json(types);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// --- API оборудование
app.post('/api/equipment', async (req, res) => {
  try {
    const { type_id, model, inventory_number, rent_price, current_condition, notes } = req.body;
    const r = await run(
      `INSERT INTO equipment (type_id, model, inventory_number, rent_price, current_condition, notes)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [type_id || null, model, inventory_number, rent_price || 0, current_condition || 'Новое', notes || null]
    );
    res.json({ id: r.lastID });
  } catch(e){ res.status(500).json({ error: e.message }); }
});

app.get('/api/equipment', async (req, res) => {
  try {
    const rows = await all(
      `SELECT e.*, t.name AS type_name FROM equipment e
       LEFT JOIN equipment_types t ON t.id = e.type_id
       ORDER BY e.id DESC`
    );
    res.json(rows);
  } catch(e){ res.status(500).json({ error: e.message }); }
});

// --- API клиенты
app.post('/api/clients', async (req,res) => {
  try {
    const { full_name, phone_or_email, address, contract_number } = req.body;
    const r = await run(
      `INSERT INTO clients (full_name, phone_or_email, address, contract_number)
       VALUES (?, ?, ?, ?)`,
      [full_name, phone_or_email, address, contract_number]
    );
    res.json({ id: r.lastID });
  } catch(e){ res.status(500).json({ error: e.message }); }
});

app.get('/api/clients', async (req,res) => {
  try { const rows = await all('SELECT * FROM clients ORDER BY id DESC'); res.json(rows); }
  catch(e){ res.status(500).json({ error: e.message }); }
});

// --- API Создание аренды
app.post('/api/rentals', async (req,res)=>{
  try{
    const { client_id, rent_date, planned_return_date, items } = req.body;
    if(!items || !Array.isArray(items) || items.length===0) return res.status(400).json({error:'Нужны items'});
    await run('BEGIN TRANSACTION');
    const rentRes = await run(
      `INSERT INTO rentals (client_id, rent_date, planned_return_date, status)
       VALUES (?, ?, ?, 'open')`,
      [client_id || null, rent_date, planned_return_date]
    );
    const rental_id = rentRes.lastID;
    let total = 0;
    for(const it of items){
      const eq = await get('SELECT * FROM equipment WHERE id=?',[it.equipment_id]);
      if(!eq || eq.status!=='available'){ await run('ROLLBACK'); return res.status(400).json({error:`Оборудование недоступно: ${it.equipment_id}`}); }
      const price = it.rent_price || eq.rent_price || 0;
      total+=Number(price);
      await run(`INSERT INTO rental_items (rental_id, equipment_id, rent_price, condition_on_issue)
                 VALUES (?,?,?,?)`, [rental_id, it.equipment_id, price, it.condition_on_issue || eq.current_condition || 'Хорошее']);
      await run('UPDATE equipment SET status=? WHERE id=?',['rented', it.equipment_id]);
      await run(`INSERT INTO equipment_history (equipment_id, event_type, note) VALUES (?, 'issue', ?)`,
                [it.equipment_id, `Выдан в аренду ${rent_date}`]);
    }
    await run('UPDATE rentals SET total_price=? WHERE id=?',[total,rental_id]);
    await run('COMMIT');
    res.json({ rental_id });
  }catch(e){ await run('ROLLBACK').catch(()=>{}); res.status(500).json({error:e.message}); }
});

// --- API Получить аренду
app.get('/api/rentals/:id', async(req,res)=>{
  try{
    const rental_id = req.params.id;
    const rental = await get('SELECT * FROM rentals WHERE id=?',[rental_id]);
    if(!rental) return res.status(404).json({error:'Аренда не найдена'});
    const items = await all(`SELECT ri.*, e.model, e.inventory_number FROM rental_items ri
                             JOIN equipment e ON e.id = ri.equipment_id WHERE ri.rental_id=?`, [rental_id]);
    res.json({ ...rental, items });
  }catch(e){ res.status(500).json({error:e.message}); }
});

// --- API Возврат
app.post('/api/return', async(req,res)=>{
  try{
    const { rental_id, returned_items, actual_return_date } = req.body;
    if(!rental_id || !Array.isArray(returned_items)) return res.status(400).json({error:'Нужны rental_id и returned_items'});
    await run('BEGIN TRANSACTION');
    for(const ri of returned_items){
      const item = await get('SELECT * FROM rental_items WHERE rental_id=? AND equipment_id=?',[rental_id, ri.equipment_id]);
      if(!item){ await run('ROLLBACK'); return res.status(400).json({error:`Позиция не найдена в аренде: ${ri.equipment_id}`}); }
      const rental = await get('SELECT * FROM rentals WHERE id=?',[rental_id]);
      const planned = new Date(rental.planned_return_date);
      const actual = new Date(actual_return_date || new Date().toISOString().slice(0,10));
      const lateDays = Math.max(0, Math.floor((actual - planned)/(1000*3600*24)));
      await run(`UPDATE rental_items SET condition_on_return=?, late_days=?, damage_fee=? WHERE id=?`,
                [ri.condition_on_return || 'Хорошее', lateDays, ri.damage_fee||0, item.id]);
      const newStatus = (ri.condition_on_return==='Неисправно'||ri.condition_on_return==='Повреждено')?'maintenance':'available';
      await run('UPDATE equipment SET current_condition=?, status=? WHERE id=?',[ri.condition_on_return||'Хорошее',newStatus, ri.equipment_id]);
      await run(`INSERT INTO equipment_history (equipment_id,event_type,note) VALUES (?,?,?)`,
                [ri.equipment_id,'return',`Возврат ${actual_return_date || new Date().toISOString()}`]);
    }
    await run('UPDATE rentals SET actual_return_date=?, status=? WHERE id=?',[actual_return_date || new Date().toISOString().slice(0,10),'closed',rental_id]);
    await run('COMMIT');
    res.json({ok:true});
  }catch(e){ await run('ROLLBACK').catch(()=>{}); res.status(500).json({error:e.message}); }
});

// --- API: Просрочки
app.get('/api/overdue', async (req, res) => {
  try {
    const rows = await all(`
      SELECT r.id as rental_id, c.full_name, c.phone_or_email, ri.equipment_id, e.inventory_number,
        r.planned_return_date,
        (julianday('now') - julianday(r.planned_return_date)) AS days_overdue
      FROM rentals r
      JOIN rental_items ri ON ri.rental_id = r.id
      LEFT JOIN clients c ON c.id = r.client_id
      LEFT JOIN equipment e ON e.id = ri.equipment_id
      WHERE r.status = 'open' AND date(r.planned_return_date) < date('now')
      ORDER BY days_overdue DESC
    `);
    res.json(rows);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
});

// --- Запуск сервера
const PORT = process.env.PORT||3000;
app.listen(PORT,()=>console.log(`Сервер запущен http://localhost:${PORT}`));