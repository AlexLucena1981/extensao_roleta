# Analisador de Roleta (Tampermonkey)

Script que roda dentro do jogo de roleta ao vivo, lê os últimos números e indica os gatilhos e entradas das estratégias V5, PRIMOS, TERMINAIS e BLOCK, com placar Win/Loss (até 2 proteções, triplicando). Só lê a tela; não clica nem aposta.

## Instalar

Página de instalação: **https://alexlucena1981.github.io/extensao_roleta/**

1. Instale a extensão **Tampermonkey** no Chrome (Chrome Web Store, desenvolvedor Jan Biniok).
2. Clique com o botão direito no ícone do Tampermonkey → **Gerenciar extensão** → ative **Permitir scripts do usuário**.
3. Abra o link abaixo e clique em **Instalar**:

   **https://raw.githubusercontent.com/AlexLucena1981/extensao_roleta/main/analisador-roleta.user.js**

4. Abra a mesa da roleta. O painel **Analisador** aparece por cima do jogo em alguns segundos.

## Atualizações

O Tampermonkey verifica este repositório automaticamente e instala versões novas. Para forçar: painel do Tampermonkey → Utilitários → Verificar atualizações de scripts.

## Estratégias

| Estratégia | Gatilho | Entrada |
|---|---|---|
| V5 | 2 números seguidos da lista (1, 2, 3, 4, 7, 9, 14–22, 25, 26, 29, 31, 32, 33), alternando baixo/alto | 19 e 31 com 5 vizinhos |
| PRIMOS | 2 números seguidos da 3ª dúzia | 30 e 35 com 5 vizinhos |
| TERMINAIS | Terminal 1–6 que pagou pelo menos 2x nos últimos 5 giros | Terminal com 2 vizinhos |
| BLOCK | 15, 18, 31, 20 ou 0; ou 2 seguidos da 2ª dúzia (mais assertivo) | 36 com 9 vizinhos e 12 com 2 vizinhos |
