export const templates = {
  classic: `:: estacao | A estação
O trem parte em cinco minutos. Na plataforma vazia, uma mala toca como um telefone.
+ Atender -> mala
+ Embarcar -> viagem

:: mala | A mala
A voz é sua, mas parece muito mais velha. “Por favor, não pegue esse trem.”
+ Deixar a mala e voltar -> estacao
+ Ficar na plataforma -> espera

:: viagem | A viagem
Você vê a estação pela janela. Na plataforma, uma versão mais velha de você segura um telefone.
@finish

:: espera | A espera
O trem desaparece na neblina. Dentro da mala, você encontra um telefone e uma lista de números. Reconhece o primeiro.
@finish`,
  shop: `@art @bilheteria
@plot Uma travessia entre duas margens.
@var moedas = 3
@var bilhete = false
@local compras = 0
@stat moedas | Moedas
@stat bilhete | Bilhete
@test volta | 1 | 0,0,1,2 | barco
@test ponte | 1 | 1,0,0,1,1 | barco

:: cais | A margem do rio
O sino anuncia a última travessia. Uma vendedora acena da janela.
+ Visitar a bilheteria -> @call loja
+ Seguir pela margem -> ponte
+ Embarcar -> barco | bilhete

:: ponte | A ponte suspensa
Há tábuas quebradas no meio da ponte. Uma passarela leva à bilheteria.
+ Entrar pela passarela -> @call loja
+ Descer ao barco -> barco | bilhete
+ Atravessar a pé -> pe

:: loja | A bilheteria
— São duas moedas por pessoa.
@if compras > 0
A vendedora entrega o bilhete ainda quente.
@end
+ Comprar bilhete -> loja | moedas >= 2 && !bilhete | moedas -= 2; bilhete = true; compras += 1
+ Voltar ao caminho -> @return

:: barco | A outra margem
O sino toca outra vez. Você ouve o som da água contra o casco.
@finish

:: pe | A pé
A última tábua range. Quando você põe os pés na terra, o barco já partiu.
@finish`,
  combat: `@var vida = 12
@var inimigo = 10
@var dano = 0
@var pocao = 1
@stat vida | Vitalidade
@stat pocao | Poções
@plot Sobreviver ao guardião da ponte.

:: ponte | A ponte
O guardião avança. Vida do oponente: {{inimigo}}.
+ Atacar -> golpe | vida > 0 && inimigo > 0 | dano = d6; inimigo -= $dano
* Beber poção -> ponte | pocao > 0 && vida > 0 | pocao -= 1; vida += 5
+ Fugir -> fuga | vida > 0
+ Cair -> derrota | vida <= 0

:: golpe | O golpe
Você causa {{dano}} pontos de dano.
+ Atravessar -> vitoria | inimigo <= 0
+ Receber contra-ataque -> ponte | inimigo > 0 | vida -= d4

:: vitoria | Vitória
O caminho está livre.
@finish

:: fuga | Fuga
Você consegue escapar.
@finish

:: derrota | Derrota
O guardião toma a ponte.
@finish`,
  mystery: `@plot Investigar o roubo do colar.
@var hora = 0
@var pista = false
@var testemunha = false
@var atraso = false
@stat hora | Horas decorridas
@event fuga | hora >= 3 | atraso = true
@goal prova | quarto,cozinha | Reunir evidências | !atraso

:: hall | O salão
O relógio marca {{hora}}.
* Examinar a janela -> quarto | !atraso | hora += 1
* Conversar com a cozinheira -> cozinha | !atraso | hora += 1
+ Acusar o mordomo -> prisao | testemunha && pista && !atraso
+ Esperar -> hall | !atraso | hora += 1
+ Sair -> fim | atraso

:: quarto | O quarto
Na janela há um botão do uniforme.
+ Guardar o botão -> hall | | pista = true

:: cozinha | A cozinha
A cozinheira viu o mordomo entrar.
+ Anotar -> hall | | testemunha = true

:: prisao | O colar
O mordomo devolve a joia.
@finish

:: fim | Tarde demais
O último trem já partiu.
@finish`,
}
