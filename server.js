// 1. Traz as ferramentas

const express = require('express');

const session = require('express-session');

const { DatabaseSync } = require('node:sqlite');



// 2. Cria o servidor

const app = express();



// 3. Banco de dados SQLite (arquivo único na pasta do projeto)

const db = new DatabaseSync('barbearia.db');



// Tabela de usuários: cliente e administrador na mesma tabela

db.exec(`

    CREATE TABLE IF NOT EXISTS usuarios (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        nome TEXT NOT NULL,

        telefone TEXT NOT NULL,

        email TEXT NOT NULL UNIQUE,

        senha TEXT NOT NULL,

        perfil TEXT NOT NULL DEFAULT 'cliente'

    )

`);

//tabela agendamento : um cliente, um barbeiro, um horário e uma dat
db.exec(`
  CREATE TABLE IF NOT EXISTS agendamentos (

        id INTEGER PRIMARY KEY AUTOINCREMENT,

        usuario_id INTEGER NOT NULL REFERENCES usuarios(id),

        servico TEXT NOT NULL,

        barbeiro TEXT NOT NULL,

        data TEXT NOT NULL,

        hora TEXT NOT NULL,

        status TEXT NOT NULL DEFAULT 'confirmado'

    )

`);

//trava para não ter dois agendamentos no mesmo horário para o mesmo barbeiro
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS trava_horario on agendamentos(barbeiro, data, hora)
  WHERE status = 'confirmado'
`);

// hash de senha >> impressão digital.

const crypto = require('crypto');

function gerarHash(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hasc = crypto.scryptSync(senha, sal, 64).toString('hex');
  return sal + ':' + hasc;
}

function conferirSenha(senha, guardada) {
  if (!guardada.includes(':')) return false;
  const [sal, hasc] = guardada.split(':');
  const tentativa = crypto.scryptSync(senha, sal, 64);
  return crypto.timingSafeEqual(Buffer.from(hasc, 'hex'), tentativa);
}


// 4. Permite ler os dados enviados pelos formulários

app.use(express.urlencoded({ extended: true }));



// 5. Sessão: o "crachá" que mantém o usuário logado entre as páginas

app.use(session({

  secret: 'barbearia-do-careca-segredo',

  resave: false,

  saveUninitialized: false

}));



// 6. Porteiros das páginas internas

function exigirLogin(req, res, next) {

  if (!req.session.usuarioId) {

    return res.redirect('/login.html');

  }

  next();

}



function exigirAdmin(req, res, next) {

  if (!req.session.usuarioId) {

    return res.redirect('/login.html');

  }

  if (req.session.perfil !== 'admin') {

    return res.redirect('/agendamento.html');

  }

  next();

}


app.get('/agendamento.html', exigirLogin);

app.get('/meus-agendamentos.html', exigirLogin);

app.get('/admin.html', exigirAdmin);



// 7. Serve os arquivos desta pasta (html, css...)

app.use(express.static(__dirname));



// 8. Página inicial manda pro login

app.get('/', (req, res) => {

  res.redirect('/login.html');

});



// 9. Recebe o cadastro e salva no banco

app.post('/cadastro', (req, res) => {

  const { nome, telefone, email, senha, confirmarSenha } = req.body;
  const nomeLimpo = (nome || '').trim();
  const telefoneLimpo = (telefone || '').replace(/\D/g, '');
  const emailLimpo = (email || '').trim().toLowerCase();

  if (nomeLimpo.length < 3) {
    return res.send('Informe seu nome. <a href="/cadastro.html">Voltar</a>');
  }

  if (![10, 11].includes(telefoneLimpo.length)) {

    return res.send('Informe um telefone válido com DDD. <a href="/cadastro.html">Voltar</a>');

  }



  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpo)) {

    return res.send('Informe um e-mail válido. <a href="/cadastro.html">Voltar</a>');

  }



  if (!senha || senha.length < 6) {

    return res.send('A senha precisa ter pelo menos 6 caracteres. <a href="/cadastro.html">Voltar</a>');

  }

  if (senha !== confirmarSenha) {

    return res.send('As senhas não conferem. <a href="/cadastro.html">Voltar</a>');

  }



  try {

    db.prepare(

      'INSERT INTO usuarios (nome, telefone, email, senha) VALUES (?, ?, ?, ?)'

    ).run(nomeLimpo, telefoneLimpo, emailLimpo, gerarHash(senha));

    res.redirect('/login.html');

  } catch (erro) {

    res.send('Esse e-mail já está cadastrado. <a href="/cadastro.html">Voltar</a>');

  }

});



// 10. Confere e-mail e senha; se bater, cria a sessão

app.post('/login', (req, res) => {

  const { email, senha } = req.body;
  const emailLimpo = (email || '').trim().toLowerCase();



  const usuario = db.prepare(

    'SELECT * FROM usuarios WHERE email = ?'

  ).get(emailLimpo);



  if (!usuario || !conferirSenha(senha, usuario.senha)) {

    return res.send('E-mail ou senha incorretos. <a href="/login.html">Voltar</a>');

  }



  req.session.usuarioId = usuario.id;

  req.session.perfil = usuario.perfil;



  if (usuario.perfil === 'admin') {

    res.redirect('/admin.html');

  } else {

    res.redirect('/agendamento.html');

  }

});

app.post('/agendar', exigirLogin, (req, res) => {
  const { servico, barbeiro, data, hora } = req.body;
  const servicosPermitidos = ['corte', 'barba', 'combo'];
  const barbeirosPermitidos = ['joao', 'pedro', 'carlos'];
  const horariosPermitidos = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

  if (!servicosPermitidos.includes(servico) ||
    !barbeirosPermitidos.includes(barbeiro) ||
    !horariosPermitidos.includes(hora) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data || '')) {
    return res.send('Dados do agendamento inválidos. <a href="/agendamento.html">Voltar</a>');
  }

  const [ano, mes, dia] = data.split('-').map(Number);
  const dataAgendamento = new Date(ano, mes - 1, dia);

  if (dataAgendamento.getFullYear() !== ano ||
    dataAgendamento.getMonth() !== mes - 1 ||
    dataAgendamento.getDate() !== dia) {
    return res.send('Data inválida. <a href="/agendamento.html">Voltar</a>');
  }

  if (dataAgendamento.getDay() === 0) {
    return res.send('A barbearia fecha no domingo. <a href="/agendamento.html">Escolher outro dia</a>');

  }

  const agora = new Date();
  const hoje = agora.getFullYear() + '-' +
    String(agora.getMonth() + 1).padStart(2, '0') + '-' +
    String(agora.getDate()).padStart(2, '0');
  const horaAtual = String(agora.getHours()).padStart(2, '0') + ':' +
    String(agora.getMinutes()).padStart(2, '0');

  if (data < hoje || (data === hoje && hora <= horaAtual)) {
    return res.send('Esse horário já passou. <a href="/agendamento.html">Escolher outro</a>');
  }
  try {
    db.prepare(

      'INSERT INTO agendamentos (usuario_id, servico, barbeiro, data, hora) VALUES (?, ?, ?, ?, ?)'

    ).run(req.session.usuarioId, servico, barbeiro, data, hora);



    res.redirect('/meus-agendamentos.html');

  } catch (erro) {

    res.send('Esse horário já está ocupado para esse barbeiro. <a href="/agendamento.html">Escolher outro</a>');

  }

});

//entrega os agendamentos do usuário logado

app.get('/api/meus-agendamentos', exigirLogin, (req, res) => {
  const lista = db.prepare(
    'SELECT * FROM agendamentos WHERE usuario_id = ? ORDER BY data, hora'
  ).all(req.session.usuarioId);

  res.json(lista);
});
//Cancelamento de agendamento do usuário logado
app.post('/api/meus-agendamentos/:id/cancelar', exigirLogin, (req, res) => {
  db.prepare(
    "UPDATE agendamentos SET status = 'cancelado' WHERE id = ? AND usuario_id = ? AND  status = 'confirmado'"
  ).run(req.params.id, req.session.usuarioId);

  res.json({ sucesso: true });
});

//Lista todos os agendamentos para o admin
app.get('/api/admin/agendamentos', exigirAdmin, (req, res) => {
  const { data, barbeiro } = req.query;
  const condicoes = [];
  const parametros = [];

  if (data) {
    condicoes.push('agendamentos.data = ?');
    parametros.push(data);
  }

  if (barbeiro) {
    condicoes.push('agendamentos.barbeiro = ?');
    parametros.push(barbeiro);
  }

  const onde = condicoes.length > 0 ? 'WHERE ' + condicoes.join(' AND ') : '';

  const lista = db.prepare(
    `SELECT agendamentos.*, usuarios.nome AS cliente, usuarios.telefone
   FROM agendamentos
   JOIN usuarios ON usuarios.id = agendamentos.usuario_id
   ${onde}
   ORDER BY data, hora`
  ).all(...parametros);
  res.json(lista);
});

//admin conclui agendamento
app.post('/api/admin/agendamentos/:id/concluir', exigirAdmin, (req, res) => {
  db.prepare(
    "UPDATE agendamentos SET status = 'concluido' WHERE id = ? AND status = 'confirmado'"
  ).run(req.params.id);

  res.json({ sucesso: true });
});
// admin cancela agendamento
app.post('/api/admin/agendamentos/:id/cancelar', exigirAdmin, (req, res) => {
  db.prepare(
    "UPDATE agendamentos SET status = 'cancelado' WHERE id = ? AND status = 'confirmado'"
  ).run(req.params.id);

  res.json({ sucesso: true });
});

//lista todo usuarios para o admin
app.get('/api/admin/usuarios', exigirAdmin, (req, res) => {
  const lista = db.prepare(
    'SELECT id, nome, telefone, email, perfil FROM usuarios ORDER BY nome'
  ).all();
  res.json(lista);
});
// admin exclui usuarios e os agendamentos
app.post('/api/admin/usuarios/:id/excluir', exigirAdmin, (req, res) => {
  const id = Number(req.params.id);

  if (id === req.session.usuarioId) {
    return res.json({ sucesso: false, mensagem: 'Você não pode excluir a si mesmo.' });
  }

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM agendamentos WHERE usuario_id = ?').run(id);
    db.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
    db.exec('COMMIT');
  } catch (erro) {
    db.exec("ROLLBACK");;
    return res.json({ sucesso: false, mensagem: 'Erro ao excluir usuário.' });
  }
  res.json({ sucesso: true });
})

// rota para alterar o contato usuario/visitante
app.get('/api/sessao', (req, res) => {
  res.json({
    logado: Boolean(req.session.usuarioId),
    perfil: req.session.perfil || null
  });

});


// 11. Encerra a sessão

app.get('/sair', (req, res) => {

  req.session.destroy(() => {

    res.redirect('/login.html');

  });

});




// 12. Liga o servidor na porta 3000

app.listen(3000, () => {

  console.log('Servidor rodando em http://localhost:3000');

});