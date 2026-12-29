 // 1. traz a biblioteca express pra dentro do projeto
const express = require('express');
// 2. cria o servidor
const app = express();
app.use(express.static(__dirname));
// 3. rota principal: quando alguen acessar a pagina principal, vai aparecer a mensagem ""
app.get('/', (req, res) => {
  res.redirect("/login.html");
});
//4. liga o servidor na porta 3000
app.listen(3000,() => {
    console.log("Servidor rodando na porta 3000");
});