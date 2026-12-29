export const example = `@plot O Último Faroleiro · Qual o preço de salvar a ilha?
@plot I. A chegada · II. A verdade · III. A tempestade
@var helena.confianca = 0
@var chave = false
@var dia = 1
@var tempestade = false
@stat dia | Dia
@stat chave | Chave de bronze
@test luz | 1 | 0,0,0 | amanhecer
@event chuva | dia >= 3 | tempestade = true
@goal segredo | arquivo,helena | Descobrir o preço da luz

:: cais | I · O cais
O mar recuou durante a noite. À sua frente, um barco repousa sobre os telhados.
+ Ajudar Helena -> helena | | helena.confianca += 1
+ Procurar a chave nos destroços -> arquivo | | chave = true
+ Correr direto ao farol -> torre

:: helena | II · A testemunha
— Cada noite de luz custa uma lembrança. Já esqueci o rosto da minha mãe.
+ Subir com Helena -> torre | | dia += 2

:: arquivo | II · O arquivo
No livro de contas, o preço da luz é medido em memórias.
+ Levar a chave -> torre | chave | dia += 2

:: torre | III · A torre
Dia {{dia}}. A lente começa a girar.
@if tempestade
Os vidros tremem com a força do vento.
@end
@if helena.confianca > 0
Helena segura sua mão.
@end
+ Desligar o mecanismo -> amanhecer | chave || helena.confianca > 0
+ Alimentar a luz -> nevoa

:: amanhecer | Amanhecer
Na escuridão, os barcos acendem suas próprias lanternas.
@finish

:: nevoa | Névoa
O farol brilha. Você já não se lembra de onde veio.
@finish`
