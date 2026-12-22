# Ateliê Inteligente

Ferramenta independente para preparar estampas, com vetorização local em SVG e reconstrução generativa via Gemini.

## Abrir e usar

1. Extraia a pasta e abra `index.html` em um navegador atualizado (Chrome, Edge ou Firefox). É necessária conexão com a internet para carregar o SDK do Supabase e usar a reconstrução com IA.
2. **Vetorização:** carregue uma arte, ajuste as cores/resolução e clique em **Gerar SVG**. Depois, use **Baixar SVG**.
3. **Reconstrução com IA:** abra a aba correspondente, carregue a imagem, pinte de vermelho a área a reconstruir (ou marque a opção de imagem inteira), escreva a instrução e clique em **Gerar reconstrução**. Confira a prévia; depois use **Usar resultado** ou **Baixar PNG**.

A URL e a chave pública publishable do Supabase deste projeto já estão preenchidas no aplicativo. A primeira geração cria uma sessão anônima automaticamente. Não é necessário digitar credenciais.

## Infraestrutura configurada

- Projeto Supabase independente: `hrshklsyrqowdzwocvdy`.
- Edge Function: `gemini-image-edit` (deploy ativo, versão 2, `verify_jwt=true`).
- Modelo: `gemini-3.1-flash-image` via Gemini Interactions API.
- Secret esperado no servidor: `GEMINI_API_KEY`.
- A chave Gemini nunca é enviada ao navegador. A chave publishable Supabase é pública por definição.

Se a reconstrução informar que `GEMINI_API_KEY` não está configurada, abra Supabase > Edge Functions > Secrets e confirme que existe exatamente esse nome. O valor nunca deve ser inserido no HTML ou enviado pelo chat.

## Limitações importantes

- A vetorização incluída é uma conversão por regiões de cor em SVG. Ela gera formas escaláveis, mas não substitui uma vetorização Bézier profissional; revise detalhes no Inkscape/Illustrator antes da impressão.
- A máscara é uma orientação visual para o Gemini, não uma garantia de inpainting pixel a pixel. O modelo pode alterar detalhes fora da área marcada.
- A geração usa a quota/cobrança da sua conta Google AI Studio. Faça testes com imagens menores primeiro.
- A sessão anônima permite autenticação técnica, mas não substitui limites de uso e monitoramento contra abuso.
- O pacote é independente do aplicativo original da Brisa do Sol.

## Arquivos

- `index.html`: aplicativo web.
- `supabase/functions/gemini-image-edit/index.ts`: código da Edge Function publicada.
- `supabase/config.toml`: configuração da função.
