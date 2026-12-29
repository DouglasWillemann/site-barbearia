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



  if (senha !== confirmarSenha) {

    return res.send('As senhas não conferem. <a href="/cadastro.html">Voltar</a>');

  }



  try {

    db.prepare(

      'INSERT INTO usuarios (nome, telefone, email, senha) VALUES (?, ?, ?, ?)'

    ).run(nome, telefone, email, gerarHash(senha));

    res.redirect('/login.html');

  } catch (erro) {

    res.send('Esse e-mail já está cadastrado. <a href="/cadastro.html">Voltar</a>');

  }

});



// 10. Confere e-mail e senha; se bater, cria a sessão

app.post('/login', (req, res) => {

  const { email, senha } = req.body;



  const usuario = db.prepare(

    'SELECT * FROM usuarios WHERE email = ?'

  ).get(email);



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