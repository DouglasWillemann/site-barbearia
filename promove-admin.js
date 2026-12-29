// Promove uma conta a administrador (uso manual, fora do site)

const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync('barbearia.db');



const resultado = db.prepare(

    "UPDATE usuarios SET perfil = 'admin' WHERE email = ?"

).run('admin@careca.com');

console.log('Contas promovidas:', resultado.changes);

