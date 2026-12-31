/**
 * src/story/gespraeche.ts: der rote Faden. Vor einer Station reden zwei Leute kurz miteinander: Was ist gerade passiert, und warum kommt
 * jetzt genau das? Jede Mission folgt mit „deshalb“ oder „aber“ aus der vorigen. Wo direkt davor ein Film läuft, steht hier nichts.
 * Nur Daten, auch tools/stimmen.mjs liest sie. en wird gesprochen, de ist der Untertitel bei deutscher Sprachwahl.
 */
import type { Sprecher } from './drehbuch';

export type Redner = Exclude<Sprecher, 'ANMELDUNG'>;
export interface Satz { readonly id: string; readonly sprecher: Redner; readonly regie: string; readonly text: string; readonly de: string }
/** nr: Kennung der Aufnahme, wenn ein Satz später dazukam und vor älteren steht. Sonst zählt die Reihenfolge. */
type Roh = readonly [wer: Redner, regie: string, en: string, de: string, nr?: number];

const ROH: Readonly<Record<string, readonly Roh[]>> = {
  // Kapitel 1: Der Kurier will einmal selbst im Freibad fahren.
  K1_M03: [
    ['RUDI', 'chewing, teasing', 'You cleared the line. A quarter of my sandwich is gone.', 'Über den Strich bist du drüber. Ein Viertel von meinem Sandwich ist weg.'],
    ['SUB', 'playful', 'Then I’m taking the step next.', 'Dann nehme ich jetzt die Stufe.'],
  ],
  K1_M04: [
    ['RUDI', 'chewing', 'Half gone! You still want to ride that wall?', 'Die Hälfte ist weg! Willst du immer noch an die Wand?'],
    ['SUB', 'confident', 'That was the bet.', 'So haben wir gewettet.'],
  ],
  K1_M05: [
    ['RUDI', 'mouth full', 'Two more bites!', 'Noch zwei Bissen!'],
    ['SUB', 'hurried', 'Coming back on two wheels. Don’t swallow!', 'Ich komm auf zwei Rollen zurück. Nicht schlucken!'],
  ],
  K1_M07: [
    ['SUB', 'pleased, to himself', 'Landed it. Rudi should have seen that.', 'Gelandet. Schade, dass Rudi das nicht gesehen hat.'],
    ['SUB', 'thinking', 'The short way to the pool goes right over that flower bed.', 'Der kürzeste Weg zum Freibad geht über das Beet.'],
  ],
  K1_M08: [
    ['SUB', 'curious, to himself', 'There’s the rail Rudi was talking about.', 'Da ist das Geländer, von dem Rudi geredet hat.'],
    ['SUB', 'careful', 'Just the first bit. Then we’ll see.', 'Erst mal nur den Anfang. Dann sehen wir weiter.'],
  ],
  K1_M09: [
    ['SUB', 'determined, to himself', 'The start works. Now all the way.', 'Der Anfang klappt. Jetzt bis ganz ans Ende.'],
  ],
  // Kapitel 2: Block 9 gegen Kaiser. Gewinnt Sub, dürfen die Kinder rein.
  K2_M02: [
    ['WANDA', 'coaching', 'You can handle the pool when it’s dry. In the final, Kaiser fills it up.', 'Im trockenen Becken fährst du gut. Aber im Finale lässt Kaiser es volllaufen.'],
    ['SUB', 'worried', 'So where do I ride?', 'Und wo fahre ich dann?'],
    ['WANDA', 'certain', 'Along the edge. Learn it while it’s still dry.', 'Oben auf der Kante. Lern sie, solange alles trocken ist.'],
  ],
  K2_M05: [
    ['PITT', 'anxious', 'Bad news. Kaiser says guests need a swim ring to compete.', 'Schlechte Nachricht. Kaiser lässt Gäste nur mit Rettungsring starten.'],
    ['SUB', 'dry', 'His lifeguard has one.', 'Sein Bademeister hat doch einen.'],
    ['PITT', 'horrified', 'Sub. No. Sub!', 'Sub. Nein. Sub!'],
  ],
  K2_M03: [
    ['WANDA', 'laughing', 'You got the ring! Now I’m turning on the water, just like in the final.', 'Du hast den Ring! Jetzt drehe ich das Wasser auf, genau wie im Finale.'],
    ['SUB', 'nervous', 'And if I fall in?', 'Und wenn ich reinfalle?'],
    ['WANDA', 'amused', 'That’s what the ring is for.', 'Dafür hast du ja den Ring.'],
  ],
  K2_TQ: [
    ['PITT', 'nervous', 'First round. Only the top four go through. We’ve never been top four.', 'Der Vorlauf. Nur die besten vier kommen weiter. Das haben wir noch nie geschafft.'],
    ['SUB', 'calm', 'Then today’s the first time.', 'Dann heute zum ersten Mal.'],
  ],
  K2_M06: [
    ['KAISER', 'offended', 'Semifinal? Not while my giant duck has no air!', 'Halbfinale? Erst wenn meine Riesenente wieder prall ist!'],
    ['SUB', 'puzzled', 'Where’s the pump?', 'Und wo ist die Pumpe?'],
    ['KAISER', 'imperious', 'Broken. Jump on the pool animals. They’re connected.', 'Kaputt. Spring auf die Schwimmtiere, die hängen alle am selben Schlauch.'],
  ],
  K2_TH: [
    ['WANDA', 'excited', 'The duck is up, he’s out of excuses. This is the semifinal!', 'Die Ente steht, jetzt hat er keine Ausrede mehr. Halbfinale!'],
    ['WANDA', 'focused', 'Win this, and Kaiser has to ride against you himself.', 'Gewinnst du, muss Kaiser selbst gegen dich fahren.'],
  ],
  K2_TF: [
    ['KAISER', 'seething', 'A sponge. On my tower. You’ll regret that.', 'Ein Schwamm. Auf meinem Turm. Das wirst du bereuen.'],
    ['SUB', 'clear', 'If I win, the kids get in.', 'Wenn ich gewinne, dürfen die Kinder rein.'],
    ['KAISER', 'shouting a command', 'Turn on the water!', 'Wasser marsch!'],
  ],
  // Kapitel 3: Val sperrt die Kinder aus der Galleria aus.
  K3_M02: [
    ['WANDA', 'pleased', 'See? In the light, your flip counts.', 'Siehst du? Im Licht zählt dein Flip.'],
    ['WANDA', 'warning', 'But Val keeps moving it. Stay inside, wherever it goes.', 'Aber Val lässt es wandern. Bleib drin, egal wohin es läuft.'],
  ],
  K3_M06: [
    ['VAL', 'smug, showman', 'All cameras on me! The delivery boy won’t be in a single shot.', 'Alle Kameras auf mich! Der Kurier kommt auf kein einziges Bild.'],
    ['WANDA', 'mischievous', 'Sub, jump into every one of them.', 'Sub, spring ihm in jedes rein.'],
  ],
  K3_M03: [
    ['VAL', 'annoyed', 'Thirty photos, and you’re in all of them. Fine. But those two rails are mine.', 'Dreißig Fotos, und du bist auf jedem. Na gut. Aber die zwei Schienen gehören mir.'],
    ['WANDA', 'quick', 'That’s where he scores the most. Show him he’s not alone.', 'Da holt er seine meisten Punkte. Zeig ihm, dass du das auch kannst.'],
  ],
  K3_TQ: [
    ['PITT', 'counting', 'You know the light, you know the rails. Now make the top four.', 'Du kennst das Licht, du kennst die Schienen. Jetzt musst du unter die besten vier.'],
    ['SUB', 'dry', 'You said “never” last time.', 'Letztes Mal hast du „noch nie“ gesagt.'],
  ],
  K3_M07: [
    ['WANDA', 'in disbelief', 'Val put up eighty mannequins. All in his shirt. That’s his audience.', 'Val hat achtzig Puppen aufgestellt. Alle in seinem Hemd. Das ist sein Publikum.'],
    ['SUB', 'innocent', 'Do they ever fall over?', 'Fallen die auch mal um?'],
    ['WANDA', 'grinning', 'Only if the first one does.', 'Nur, wenn die erste umfällt.'],
  ],
  K3_TH: [
    ['VAL', 'despairing', 'My whole audience is on the floor!', 'Mein ganzes Publikum liegt am Boden!'],
    ['WANDA', 'focused', 'Win the semifinal now, and he has to skate himself.', 'Gewinn jetzt das Halbfinale, dann muss er selbst fahren.'],
  ],
  K3_TF: [
    ['VAL', 'smug', 'In the final, the light only follows me.', 'Im Finale folgt das Licht nur mir.'],
    ['SUB', 'calm', 'Then I’ll follow you.', 'Dann folge ich dir.'],
  ],
  K3_M05: [
    ['SUB', 'happy, to himself', 'Mika makes the coffee. I bring the rolls.', 'Mika macht den Kaffee. Ich bringe die Brötchen.'],
  ],
  // Kapitel 4: Cass hetzt die Nachtschicht auf Block 9.
  K4_M02: [
    ['WANDA', 'coaching', 'You’ve got the belts. Now watch Breaker’s fist.', 'Die Bänder kannst du. Jetzt achte auf Breakers Faust.'],
    ['WANDA', 'certain', 'When it goes up, the ramp moves from the right to the left.', 'Geht sie hoch, wandert die Rampe von rechts nach links.'],
  ],
  K4_M06: [
    ['PITT', 'scared', 'We can’t sign up. Her guard dog won’t let anyone through.', 'Wir kommen nicht zur Anmeldung. Ihr Wachhund lässt keinen durch.'],
    ['SUB', 'gentle', 'He’s made of metal. And he’s missing three screws.', 'Der ist ja aus Blech. Und ihm fehlen drei Schrauben.'],
  ],
  K4_M03: [
    ['BREAKER', 'deep, slow', 'My dog likes you. That’s not enough.', 'Mein Hund mag dich. Das reicht mir nicht.'],
    ['BREAKER', 'deep, commanding', 'Six flips, one lap. Then I’ll put you on the list.', 'Sechs Flips, eine Runde. Dann schreibe ich dich auf die Liste.'],
  ],
  K4_TQ: [
    ['PITT', 'amazed', 'She really wrote you down! Top four, Sub. One more time.', 'Sie hat dich wirklich aufgeschrieben! Unter die besten vier, Sub. Noch mal.'],
  ],
  K4_M07: [
    ['BREAKER', 'deep, flat', 'No semifinal yet. Three cars still have to go in the scrap.', 'Noch kein Halbfinale. Drei Autos müssen erst in den Schrott.'],
    ['SUB', 'helpful', 'Then I’ll finish the shift with you.', 'Dann helfe ich euch bei der Schicht.'],
  ],
  K4_TH: [
    ['BREAKER', 'deep, approving', 'Good shift. Now beat my crew.', 'Gute Schicht. Jetzt schlag meine Leute.'],
  ],
  K4_TF: [
    ['BREAKER', 'deep, calm', 'After half time, I move the ramps faster.', 'Ab der Hälfte baue ich schneller um.'],
    ['SUB', 'focused', 'I’ll keep an eye on your hand.', 'Ich achte auf deine Hand.'],
  ],
  // Kapitel 5: die Wette, von der das Team nichts weiß.
  K5_S01: [
    ['CASS', 'almost generous', 'Three spots open. Three to go. Beat the last three crews, and the whole city is yours to skate.', 'Drei Plätze sind offen, drei fehlen noch. Schlagt die letzten drei Teams, dann gehört euch die ganze Stadt.'],
    ['SUB', 'checking', 'Everybody gets in?', 'Alle dürfen rein?'],
    ['CASS', 'quiet, unhurried', 'Everybody. But lose once, and I lock every gate again. Even the pool.', 'Alle. Aber verlierst du ein einziges Mal, schließe ich alles wieder ab. Auch das Freibad.'],
    ['CASS', 'amused', 'Want to ask your friends first?', 'Willst du erst deine Freunde fragen?'],
    ['SUB', 'too sure', 'I know what they’ll say. Deal.', 'Ich weiß, was sie sagen. Die Wette gilt.'],
  ],
  K5_S02: [
    ['LIO', 'introducing himself', 'I’m Lio Ferro. I drive for Cab 44.', 'Ich bin Lio Ferro. Ich fahre für Cab 44.'],
    ['NINO', 'grinning', 'I’m Nino, his twin. I finish his sentences.', 'Ich bin sein Zwilling Nino. Ich bringe seine Sätze zu Ende.'],
    ['SUB', 'alarmed', 'Is that your taxi? My sandwich box is on the roof!', 'Ist das euer Taxi? Auf dem Dach steht meine Sandwichkiste!'],
    ['LIO', 'watching the cab leave', 'He ordered it…', 'Er hat es bestellt…'],
    ['NINO', 'delighted', '…to go.', '…zum Mitnehmen.'],
  ],
  K5_M02: [
    ['LIO', 'cheerful', 'You got your box back. Nice. But our floor is…', 'Du hast deine Kiste wieder. Schön. Aber der Boden ist…'],
    ['NINO', 'cutting in', '…freshly painted. Touch it and you’re out!', '…frisch gestrichen. Wer ihn berührt, fliegt raus!'],
    ['SUB', 'looking up', 'Good thing your taxis have roofs.', 'Zum Glück haben eure Taxis Dächer.'],
  ],
  K5_M03: [
    ['LIO', 'celebrating', 'Twelve roofs! That calls for a party. Nino, hold the disco ball and I’ll…', 'Zwölf Dächer! Das feiern wir. Nino, halt die Discokugel fest, ich mach…'],
    ['NINO', 'confused', '…I thought you were holding it.', '…ich dachte, du hältst sie.'],
    ['SUB', 'panicking', 'It’s rolling straight at me!', 'Die rollt genau auf mich zu!'],
  ],
  K5_M04: [
    ['LIO', 'amused', 'That noise woke up all our drivers. Now they’re…', 'Der Krach hat alle Fahrer geweckt. Jetzt haben sie…'],
    ['NINO', 'cutting in', '…hungry! All eight of them. And they can’t stop.', '…Hunger! Alle acht. Und anhalten dürfen sie nicht.'],
    ['SUB', 'confident', 'Then I’ll deliver on the move.', 'Dann liefere ich in voller Fahrt.'],
  ],
  K5_TQ: [
    ['PITT', 'puzzled', 'Everyone’s fed, on to the first round. Sub, somebody said something about a bet?', 'Alle sind satt, jetzt kommt der Vorlauf. Du, Sub, was reden die hier von einer Wette?'],
    ['SUB', 'evasive', 'Later, Pitt. I have to ride.', 'Später, Pitt. Ich muss fahren.'],
  ],
  K5_M05: [
    ['LIO', 'matter of fact', 'For the semifinal, the track has to be clear. There are still…', 'Fürs Halbfinale muss die Bahn frei sein. Da stehen noch…'],
    ['NINO', 'cutting in', '…thirty cones. Use the tire!', '…dreißig Pylonen. Nimm den Reifen!'],
  ],
  K5_TH: [
    ['MIKA', 'worried', 'Cass is smiling tonight. He only does that when he thinks he’s already won. Did you promise him something?', 'Cass lächelt heute. Das macht er nur, wenn er glaubt, dass er schon gewonnen hat. Hast du ihm was versprochen?', 3],
    ['SUB', 'evasive', 'Nothing I can’t win.', 'Nichts, was ich nicht gewinnen kann.', 4],
    ['NINO', 'competitive', 'Semifinal. You against me!', 'Halbfinale. Du gegen mich!', 1],
    ['SUB', 'uneasy, under his breath', 'One loss and the kids are locked out again.', 'Verliere ich einmal, stehen die Kinder wieder vor dem Tor.', 2],
  ],
  K5_M06: [
    ['WANDA', 'practical', 'You’re in the final! But first, our sponge goes up on the roof.', 'Du bist im Finale! Aber erst muss unser Schwamm aufs Dach.'],
    ['LIO', 'innocent', 'Oh no, our taxis are parked in the…', 'Oh nein, unsere Taxis stehen mitten…'],
    ['NINO', 'grinning', '…way.', '…im Weg.'],
    ['SUB', 'cheeky', 'Perfect ramps. Thanks.', 'Super Rampen. Danke.'],
  ],
  K5_TF: [
    ['LIO', 'serious for once', 'One last race. You against…', 'Ein letztes Rennen. Du gegen…'],
    ['NINO', 'serious for once', '…both of us.', '…uns beide.'],
    ['SUB', 'challenging', 'And I’m taking your caps with me.', 'Und eure Mützen nehme ich mit.'],
  ],
  K5_S03: [
    ['LIO', 'giving in happily', 'The garage is open…', 'Das Parkhaus ist offen…'],
    ['NINO', 'with a flourish', '…for everybody.', '…für alle.'],
    ['WANDA', 'reading, shocked', 'Sub, what is this? One loss and Cass gets every park back?', 'Sub, was ist das hier? Wenn du einmal verlierst, kriegt Cass alle Plätze zurück?'],
    ['SUB', 'trying to reassure her', 'We just won. We can beat the other two.', 'Wir haben doch gewonnen. Die anderen zwei schaffen wir auch.'],
    ['WANDA', 'low, hurt', 'Who’s “we”? I only see your name.', 'Wer ist denn „wir“? Hier steht nur dein Name.'],
  ],
  // Kapitel 6: Der Ruhm steigt Sub zu Kopf.
  K6_S01: [
    ['MAESTRO', 'almost whispering', 'Listen. On my square, even your wheels play along.', 'Hör zu. Auf meinem Platz spielen sogar deine Rollen mit.'],
    ['SUB', 'vain, to photographers', 'Did you get the back of the jacket? It says Sub!', 'Habt ihr die Jacke auch von hinten? Da steht Sub drauf!'],
    ['MAESTRO', 'without smiling', 'You missed your cue.', 'Du hast deinen Einsatz verpasst.'],
    ['MAESTRO', 'counting him in', 'The staircase is a piano. I play, you repeat.', 'Die Treppe ist ein Klavier. Ich spiele vor, du spielst nach.'],
  ],
  K6_M02: [
    ['MAESTRO', 'softly', 'Beautiful. So beautiful that my audience fell asleep.', 'Schön gespielt. So schön, dass mein Publikum eingeschlafen ist.'],
    ['MAESTRO', 'whispering', 'Not a sound until the cymbal crash. That one is yours.', 'Kein Ton bis zum Beckenschlag. Den übernimmst du.'],
  ],
  K6_M03: [
    ['MAESTRO', 'dismayed', 'Your crash scared the ducklings. Seven of them, lost in my foyer.', 'Dein Beckenschlag hat die Küken erschreckt. Sieben Stück irren durch mein Foyer.'],
    ['SUB', 'impatient', 'I’ve got a photo shoot.', 'Ich hab gleich einen Fototermin.'],
    ['MAESTRO', 'stern', 'They want their fountain.', 'Sie wollen zu ihrem Brunnen.'],
  ],
  K6_TQ: [
    ['SUB', 'excited', 'First round! Did you see all those cameras, Wanda?', 'Der Vorlauf! Hast du die vielen Kameras gesehen, Wanda?'],
    ['WANDA', 'cool', 'I saw your signature. Don’t lose, Sub. For the kids.', 'Ich hab deine Unterschrift gesehen. Verlier nicht, Sub. Für die Kinder.'],
  ],
  K6_M04: [
    ['MAESTRO', 'solemn', 'You’re through. Second act: four stage sets, two stars in each.', 'Du bist weiter. Zweiter Akt: vier Bühnenbilder, in jedem zwei Sterne.'],
    ['SUB', 'vain', 'And I’m the third.', 'Und ich bin der dritte.'],
  ],
  K6_M05: [
    ['MAESTRO', 'courteous', 'Tonight is our hundredth show. Please bring the cake to my box.', 'Heute ist unsere hundertste Vorstellung. Bring bitte die Torte in meine Loge.'],
    ['SUB', 'offended', 'I’m the star here, not the delivery guy.', 'Ich bin hier der Star und nicht der Kurier.'],
    ['WANDA', 'quiet', 'I liked the delivery guy.', 'Den Kurier mochte ich lieber.'],
  ],
  K6_M06: [
    ['PITT', 'worried', 'No final until the sponge hangs in the highest box. There are no stairs.', 'Kein Finale, bevor der Schwamm in der höchsten Loge hängt. Und da führt keine Treppe hin.'],
    ['SUB', 'showing off', 'Who needs stairs? There’s a chandelier.', 'Wer braucht eine Treppe? Da hängt ein Kronleuchter.'],
  ],
  K6_TF: [
    ['MIKA', 'gently', 'You didn’t come for coffee this morning.', 'Du warst heute Morgen nicht zum Kaffee da.', 2],
    ['SUB', 'casual', 'I had a photo shoot.', 'Ich hatte einen Fototermin.', 3],
    ['MIKA', 'sad', 'Eight kilometers never stopped you before.', 'Acht Kilometer haben dich sonst nie abgehalten.', 4],
    ['MAESTRO', 'formal', 'The final. Never play me the same trick twice.', 'Das Finale. Spiel mir keinen Trick zweimal.', 1],
  ],
  K6_S02: [
    ['MAESTRO', 'warm for the first time', 'The square is open. That last jump was beautiful. My hand on it.', 'Der Platz ist offen. Dein letzter Sprung war wunderschön. Meine Hand darauf.'],
    ['SUB', 'calling past him', 'Cass! You and me. From the roof to the fountain!', 'Cass! Du gegen mich. Vom Dach bis zum Brunnen!'],
    ['WANDA', 'urgent', 'Sub, he’s holding out his hand! And you’re betting everything we have!', 'Sub, er hält dir die Hand hin! Und du setzt alles aufs Spiel, was wir haben!'],
    ['CASS', 'pleasantly', 'I’ve been waiting for this.', 'Darauf habe ich gewartet.'],
  ],
  K6_S03: [
    ['CASS', 'matter of fact', 'You lost. Your board, please.', 'Du hast verloren. Dein Brett, bitte.'],
    ['SUB', 'shaken', 'Saw it in half if you want. But let the others ride.', 'Säg es von mir aus durch. Aber lass die anderen fahren.'],
    ['CASS', 'cool', 'You signed for everyone. Every gate is locked.', 'Du hast für alle unterschrieben. Ab jetzt sind alle Tore zu.'],
    ['SUB', 'looking for her', 'I thought I could win it for us.', 'Ich dachte, ich gewinne das für uns.'],
    ['WANDA', 'quiet, sad', 'You never asked us.', 'Du hast uns nie gefragt.'],
  ],
  // Kapitel 7: Wiedergutmachung, einer nach dem anderen.
  K7_M01: [
    ['SUB', 'crushed, to himself', 'Half a board. No team. And it’s raining.', 'Ein halbes Brett. Kein Team. Und es regnet.'],
    ['RUDI', 'kind, on the phone', 'Come home first, kid. Then we’ll talk.', 'Komm erst mal nach Hause, Junge. Dann reden wir.'],
  ],
  K7_M02: [
    ['RUDI', 'warm', 'I run the sandwich kiosk now. I need dough, and you need a job.', 'Der Sandwichkiosk gehört jetzt mir. Ich brauche Teig, und du brauchst Arbeit.'],
    ['SUB', 'humble', 'I’ll roll it through the Galleria. I owe Val an apology anyway.', 'Ich rolle ihn durch die Galleria. Bei Val muss ich mich sowieso entschuldigen.'],
  ],
  K7_M03: [
    ['RUDI', 'proud', 'Five sandwiches from your dough. Watch out for the seagulls!', 'Aus deinem Teig sind fünf Sandwiches geworden. Pass auf die Möwen auf!'],
    ['SUB', 'waving it off', 'What seagulls?', 'Welche Möwen?'],
    ['RUDI', 'sighing', 'Those seagulls.', 'Die Möwen.'],
  ],
  K7_M04: [
    ['KAISER', 'calling for help', 'Help! Cass locked the pool, and I’m still in it!', 'Hilfe! Cass hat das Freibad abgeschlossen, und ich bin noch drin!'],
    ['SUB', 'surprised', 'Kaiser? How long have you been floating there?', 'Kaiser? Wie lange treibst du da schon?'],
    ['KAISER', 'pitiful', 'Since yesterday. And I can’t swim!', 'Seit gestern. Und ich kann nicht schwimmen!'],
  ],
  K7_M05: [
    ['BREAKER', 'deep, tired', 'Cass shut the mill. Sixty people. No work, no dinner.', 'Cass hat das Werk zugemacht. Sechzig Leute. Keine Arbeit, kein Abendessen.'],
    ['SUB', 'sincere', 'That’s my fault. Sixty sandwiches, on me.', 'Das ist meine Schuld. Sechzig Sandwiches, auf meine Rechnung.'],
  ],
  K7_S01: [
    ['MIKA', 'tapping a dead microphone', 'My brother cut my power. The radio’s dead.', 'Mein Bruder hat mir den Strom abgedreht. Das Radio ist tot.'],
    ['SUB', 'quietly', 'I bet everything you all had. I should have asked. I’m sorry, Mika.', 'Ich hab alles verwettet, was ihr hattet. Ich hätte euch fragen müssen. Es tut mir leid, Mika.'],
    ['MIKA', 'softening', 'Then help me get back on the air. There are three antennas up there.', 'Dann hilf mir, wieder auf Sendung zu gehen. Da oben stehen drei Antennen.'],
  ],
  K7_M07: [
    ['MIKA', 'live on air, urgent', 'This is Mika, back on the air! Sub, get to the car wash.', 'Hier ist Mika, wieder auf Sendung! Sub, fahr zur Waschanlage.'],
    ['SUB', 'confused', 'Why? What’s there?', 'Warum? Was ist da?'],
    ['MIKA', 'hiding a smile', 'Don’t ask. Hurry!', 'Frag nicht. Beeil dich!'],
    ['MIKA', 'warm, quiet', 'And Cass, if you’re listening: you were a delivery boy once, too.', 'Und Cass, falls du zuhörst: Du warst auch mal Lieferjunge.'],
  ],
  K7_S02: [
    ['VAL', 'proud', 'Surprise! We glued your board. All five stripes.', 'Überraschung! Wir haben dein Brett geklebt. Mit allen fünf Streifen.'],
    ['SUB', 'moved', 'Maestro, you held out your hand, and I looked right past you. I’m sorry.', 'Maestro, du hast mir die Hand gereicht, und ich hab an dir vorbeigesehen. Es tut mir leid.'],
    ['MAESTRO', 'warm', 'This time, you came in right on cue.', 'Diesmal kam dein Einsatz genau richtig.'],
    ['WANDA', 'firm but smiling', 'So? Do we ask Cass for a rematch? All of us, this time?', 'Und? Fordern wir Cass noch mal heraus? Diesmal alle zusammen?'],
    ['SUB', 'smiling', 'Thanks for asking.', 'Danke, dass du fragst.'],
  ],
  // Kapitel 8: gemeinsam gegen Cass.
  K8_S01: [
    ['SUB', 'calling up', 'Cass! We want a rematch. All of us!', 'Cass! Wir wollen ein Rückspiel. Wir alle!'],
    ['CASS', 'over the intercom', 'Come on up. Sadly, the elevators are out of service.', 'Dann kommt hoch. Die Aufzüge sind leider außer Betrieb.'],
    ['BREAKER', 'deep, rolling up sleeves', 'I can fix that. Get the office out of my way.', 'Das kriege ich hin. Räum mir das Büro aus dem Weg.'],
  ],
  K8_M02: [
    ['WANDA', 'pointing', 'The office is clear. But look outside: his crown, all over the glass.', 'Das Büro ist leer. Aber schau mal raus: Seine Krone klebt am ganzen Turm.'],
    ['PITT', 'proud', 'We’re from a car wash. I brought the sponge!', 'Wir kommen aus der Waschanlage. Ich hab den Schwamm dabei!'],
  ],
  K8_M03: [
    ['BREAKER', 'deep, satisfied', 'Elevators are running. The doors are stuck.', 'Die Aufzüge fahren wieder. Aber die Türen klemmen.'],
    ['SUB', 'cheerful', 'I don’t need doors. I’ll ride on top.', 'Ich brauche keine Tür. Ich fahre oben drauf mit.'],
  ],
  K8_M04: [
    ['MAESTRO', 'solemn', 'From here on, we go together. Each of us carries the baton a little way.', 'Ab hier gehen wir zusammen. Jeder trägt den Stab ein Stück.'],
    ['KAISER', 'booming', 'I’m first!', 'Ich zuerst!'],
    ['VAL', 'sighing', 'Of course you are.', 'Natürlich.'],
  ],
  K8_TH: [
    ['CASS', 'polite', 'My crew first. Then we’ll talk.', 'Erst gegen meine Leute. Dann reden wir.'],
    ['WANDA', 'warm', 'Go on, Sub. We’re all here this time.', 'Los, Sub. Diesmal sind wir alle da.'],
  ],
  K8_M05: [
    ['CASS', 'over the noise of a helicopter', 'The final is on the roof across the way. I’m taking the helicopter.', 'Das Finale ist drüben auf dem Dach. Ich nehme den Hubschrauber.'],
    ['SUB', 'spreading his jacket', 'And I’m taking my jacket.', 'Und ich nehme meine Jacke.'],
  ],
  K8_TF1: [
    ['CASS', 'impressed despite himself', 'You actually flew here.', 'Du bist wirklich hergeflogen.'],
    ['SUB', 'clear', 'If I win, every gate stays open. For good.', 'Wenn ich gewinne, bleiben alle Tore offen. Für immer.'],
    ['CASS', 'quiet', 'Then win.', 'Dann gewinn.'],
    ['SUB', 'curious', 'You used to deliver, too?', 'Du hast auch mal ausgeliefert?'],
    ['CASS', 'quiet, bitter', 'Pizza. Two years. Nobody asked my name, and nobody let me in.', 'Pizza. Zwei Jahre lang. Keiner hat nach meinem Namen gefragt, und keiner hat mich reingelassen.'],
    ['CASS', 'cold', 'Now I’ve got the keys.', 'Jetzt hab ich die Schlüssel.'],
    ['SUB', 'calm', 'Then you know what it’s like outside the gate.', 'Dann weißt du ja, wie es vor dem Tor ist.'],
  ],
  K8_S02: [
    ['MIKA', 'on the microphone', 'Round one goes to… wait. The board just says “delivery”.', 'Die erste Runde geht an… Moment. Auf der Tafel steht nur „Lieferung“.'],
    ['MIKA', 'gently', 'All this time, and I never asked. What name do you want up there?', 'Die ganze Zeit hab ich nie gefragt. Welcher Name soll da oben stehen?'],
  ],
  K8_TF2: [
    ['CASS', 'looking up, alarmed', 'The crown is coming loose. It’s going to roll through the whole city!', 'Die Krone löst sich. Die rollt gleich durch die ganze Stadt!'],
    ['SUB', 'pushing off', 'Then we catch it. Together!', 'Dann fangen wir sie. Zusammen!'],
  ],
  K8_M06: [
    ['CASS', 'out of breath, in disbelief', 'You could have won alone.', 'Du hättest allein gewinnen können.'],
    ['SUB', 'warm, wry', 'I tried that already.', 'Hab ich schon versucht.'],
    ['CASS', 'unsure', 'What now?', 'Und jetzt?'],
    ['SUB', 'happy', 'Now we pick everybody up. The city is open!', 'Jetzt holen wir alle ab. Die Stadt ist offen!'],
    ['MIKA', 'warm', 'Cass? Breakfast at my place tomorrow.', 'Cass? Morgen Frühstück bei mir.'],
    ['CASS', 'dry, touched', 'Is your coffee still terrible?', 'Ist dein Kaffee immer noch so furchtbar?'],
    ['MIKA', 'laughing', 'Worse. Sub, you’re coming too.', 'Noch schlimmer. Sub, du kommst auch.'],
    ['SUB', 'smiling', 'Eight kilometers. Worth it.', 'Acht Kilometer. Lohnt sich.'],
  ],
  K8_S03: [
    ['CASS', 'at the counter', 'I’ve never had one of these. What do you recommend?', 'Ich hatte noch nie so eins. Was empfiehlst du?'],
    ['RUDI', 'dry', 'I only make one kind. Fourteen fifty.', 'Ich mache nur eine Sorte. Vierzehn fünfzig.'],
    ['CASS', 'embarrassed', 'I’ve only got fourteen twenty five.', 'Ich hab nur vierzehn fünfundzwanzig.'],
    ['SUB', 'laughing softly', 'I’ve got the rest.', 'Den Rest hab ich.'],
  ],
};

export const GESPRAECHE: Readonly<Record<string, readonly Satz[]>> = Object.fromEntries(Object.entries(ROH).map(([station, saetze]) =>
  [station, saetze.map(([sprecher, regie, text, de, nr], i) => ({ id: `G_${station}_${nr ?? i + 1}`, sprecher, regie, text, de }))]));
export const GESPRAECH_SAETZE: readonly Satz[] = Object.values(GESPRAECHE).flat();

/** Worum es im Kapitel geht: Das steht während jeder Fahrt klein über dem Auftrag und beim Weiterspielen im Menü. */
export const KAPITEL: readonly { readonly ziel: string; readonly bisher: string }[] = [
  { ziel: 'Komm ins Freibad', bisher: 'Du lieferst nachts Sandwiches aus. Dein Traum: einmal selbst im Freibad fahren.' },
  { ziel: 'Öffne das Freibad für alle', bisher: 'Block 9 hat dich als vierten Fahrer aufgenommen. Besiegst du Kaiser, dürfen auch die Kinder ins Freibad.' },
  { ziel: 'Öffne die Galleria für alle', bisher: 'Das Freibad ist offen. Aber Val hat die Kinder aus der Galleria geworfen.' },
  { ziel: 'Öffne das Stahlwerk für alle', bisher: 'Cass Roth will seine Plätze zurück und hetzt alle Teams auf euch. Zuerst kommt Breaker.' },
  { ziel: 'Gewinne das Parkhaus', bisher: 'Drei Plätze sind offen. Du hast mit Cass um die ganze Stadt gewettet, und dein Team weiß nichts davon.' },
  { ziel: 'Gewinne den Opernplatz', bisher: 'Wanda kennt jetzt die Wette. Verlierst du ein einziges Mal, sind alle Plätze wieder zu.' },
  { ziel: 'Mach es bei allen wieder gut', bisher: 'Du hast gegen Cass verloren. Dein Brett ist zersägt, und alle Plätze sind gesperrt.' },
  { ziel: 'Hol die Stadt zurück', bisher: 'Alle halten wieder zu dir. Zusammen fordert ihr Cass zum Rückspiel heraus.' },
];
export const kapitelVon = (id: string): number => Number(id[1]);
