# RC21 — Reconsolidação técnica
Base preservada: 163deb75284ec38d3829214372fb69e58a3892f3 (RC20 HD Fullscreen, QA201).
Branch de integração: feature/nova-arcadia-v20-rc21-reconsolidation. Não atualizar main antes de validar esta base.
## Alterações
- Reparação volta a verificar a presença dos sete arquivos embutidos. Progresso diferencia cópia/extração e bytes efetivamente verificados; 100% exige sete distritos.
- Filtragem de eventos nativos por distrito; escolhas vazias ou texto JSX não são decisões. Debounce de ações e registro de cenas também no autoplay.
- Recuperação do índice ausente de salvamentos, preservando o significado do índice vazio intencional. Importação V-09 isolada do slot anterior e validação sem mutação da missão importada.
- Regressão RC21 incorporada ao conjunto de QA RC20.
## Portões antes da entrega
- QA automatizado e TypeScript/Vite bem-sucedidos; confirmar resultado no Actions, não apenas existência do teste.
- Gerar APK integral na branch de assinatura QA201 com checkout fixado ao commit aprovado, os sete ZIPs originais e a mesma identidade de assinatura. Preservar os recursos de áudio e os saves.
- Teste de instalação offline limpa, atualização RC20->RC21, retorno do Android e sessão de campanha por toque, incluindo Amara, combate, cura, recompensas e retomada de save.
- Verificar SHA256 do APK e preservar uma cópia fora de artefatos com expiração. RC20: https://github.com/zezinhord/cyberpunk-tactital-rpg/actions/runs/45422510881 (artefato expira 24/12/2026).
- Não substituir pelo APK Lite nem distribuir distritos opcionais. Não declarar estabilidade de aparelho físico sem teste.

## Incidente de assinatura 08/12/2026
O QA completo passou (48138090063). O APK QA201 parou por ausência da chave no cache (48138099737). Não recriar chave usando o mesmo applicationId. Criar edição paralela de teste com applicationId qa202.r<run>a<attempt>, assinatura efêmera exclusiva e todos os sete arquivos obrigatórios. Não é Lite e não substitui QA201; transferir personagem via exportação/importação do próprio jogo. Não prometer upgrade direto desta edição. Para distribuição durável, recuperar chave QA201 original ou provisionar chave de assinatura sob controle do proprietário, com novo ID estável e migração via backup. Nunca publicar chaves em artefatos, código ou logs.
