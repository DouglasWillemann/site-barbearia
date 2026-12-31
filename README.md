# Barbearia do Careca

Sistema web de agendamento para barbearia, desenvolvido como projeto de estudos.

O cliente se cadastra, faz login e agenda o próprio horário pelo site.
Se o horário do barbeiro estiver livre, o agendamento é confirmado na hora,
sem precisar de aprovação manual.

## O que o sistema faz

- Cadastro e login de clientes, com senha protegida por hash
- Agendamento de corte, barba ou combo, com escolha de barbeiro, dia e hora
- Trava contra dois agendamentos no mesmo barbeiro, dia e horário
- Cliente vê e cancela os próprios agendamentos
- Painel do administrador com a agenda completa, filtro por data e barbeiro,
  concluir/cancelar agendamentos e gestão de usuários cadastrados
- Página de contato com WhatsApp, Instagram e localização
- Layout responsivo, com tabelas roláveis no celular

## Regras da barbearia

- Barbeiros: João, Pedro e Carlos
- Serviços: corte, barba e combo (corte + barba)
- Horários: segunda a sábado, das 8h às 17h (sem agendamento às 12h)
- Domingo: fechado

## Tecnologias

- HTML e CSS
- JavaScript com Node.js e Express
- SQLite (banco de dados em arquivo, usando o módulo embutido do Node)
- Sessões de login com express-session

## Como rodar

Pré-requisito: Node.js instalado.

```bash
npm install
npm start
```

Depois abra http://localhost:3000 no navegador.
O banco de dados é criado automaticamente na primeira execução.

-- DOUGLAS WILLEMANN -- 31/12/2026
