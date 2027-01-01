# hairtrigger

How many milliseconds can you feel? A blind test that finds out, and draws the answer on the globe.

![A light swings across the question. A or B is late. Then 14 ms, and a lit circle around London.](docs/hairtrigger.gif)

**[fvtr.github.io/hairtrigger](https://fvtr.github.io/hairtrigger/)**

A light follows your hand. A and B look the same, but one of them is late by a few milliseconds. You say which. After 30 to 40
rounds the page knows your limit, and how sure it is of it: "14 ms, somewhere between 8 and 19".

Then it draws a circle around your city. Light in a glass fibre gets 1,400 km away and back in 14 ms, so whatever has to ask
somebody farther away before it moves will always feel late to you. No connection you can buy changes that.

It also shows one of your own strokes fifty times slower with the lag in it, what 14 ms is next to a picture at 60, 144, 240 and
480 Hz, and every round you played. The link you send carries your number and nothing else.

## how it works

**The delay.** A late dot is easy to fake badly: hold it back a frame, and 3 ms become 16.7. This page keeps every report of the
mouse with its time stamp (`getCoalescedEvents`) and draws the late light where the hand was *d* ms before the newest report, read
between the reports. The other one is drawn at the newest report itself, so nothing is added to it. `js/hand.js`, no dependencies.

**The questions.** After [QUEST+](https://doi.org/10.1167/17.3.10) (Watson, 2017). It keeps a probability for every possible person
and asks for the delay that should teach it the most. Every sixth round is easy on purpose. The limit is the delay you pick correctly
three times out of four, the range holds 90 % of the probability. `js/method.js`, no dependencies.

**Fair play.** Switching goes through 0.15 s of dark, so the jump between A and B can't be seen. The cursor is hidden, because it is
faster than any page. Rounds in which the window changed or the screen stuttered are
thrown away and repeated. After four stutters in a row the round counts, and the answer says so.

**The circle.** Radius = limit x 200 km / 2. The city comes from your time zone, which the browser knows. Drag the globe to stand
somewhere else.

One page, no build step, no libraries. It loads nothing from other servers, sends nothing and stores nothing.

## measured

**Is the delay real?** A made-up hand crosses the page at 1000 px/s, and the middle of the light is looked up in the pixels of every
frame. Each row is the lowest and highest of three runs or more, with 60, 144 and 1000 mouse reports a second. `node test/delay.mjs`

| asked | Chromium 149 | Firefox 151 | WebKit 26.5 | Chrome 159, Windows 11 |
|---|---|---|---|---|
| 1 ms | 1.00 | 0.97 to 1.00 | 1.00 | 1.00 |
| 3 ms | 3.00 | 2.99 to 3.00 | 3.00 | 3.00 |
| 8 ms | 8.00 | 8.00 | 8.00 | 8.00 |
| 20 ms | 20.00 | 20.00 | 20.00 | 20.00 |
| 60 ms | 60.00 | 60.00 | 60.00 | 60.00 |
| 20 ms, moved through the browser's own mouse input | 19.85 to 19.97 | 19.93 to 20.00 | 19.79 to 20.04 | 19.99 to 20.00 |

**Does the method find the limit?** 2,000 simulated people per row, limits from 4 to 120 ms, up to 8 % slips. `node test/method.mjs`

| rounds | middle error | half are within | 9 of 10 are within | the range holds the truth | no limit found |
|---|---|---|---|---|---|
| 30 | +4.5 % | 23 % | 85 % | 93.3 % | 7.3 % |
| 40 | +0.9 % | 20 % | 66 % | 93.6 % | 2 % |
| 30 to 40, as on the page | +0.2 % | 19 % | 65 % | 94.8 % | 2 % |

People with very small limits come out a little too high (4 to 12 ms: +11 %), very large ones a little too low (40 to 120 ms: -5 %).
Of 2,000 people who toss a coin, none got a number. The page asks for odds of 100 to 1 before it names one, and otherwise says it couldn't find a limit.

**Is the circle right?** Straight lines against the length of real cables. `node test/reach.mjs`

| cable | between | straight, km | cable, km | times as long | our best case, ms | light in the cable, ms |
| --- | --- | --- | --- | --- | --- | --- |
| FARICE-1 | Seyðisfjörður, Dunnet Bay | 924 | 1205 | 1.3 | 9.2 | 12.1 |
| Southern Cross | Sydney, Auckland | 2143 | 2280 | 1.06 | 21.4 | 22.8 |
| Southern Cross | Spencer Beach, Morro Bay | 3815 | 4135 | 1.08 | 38.2 | 41.4 |
| Southern Cross | Kahe Point, Hillsboro | 4169 | 4540 | 1.09 | 41.7 | 45.4 |
| EXA Express | Halifax, Brean | 4437 | 4600 | 1.04 | 44.4 | 46 |
| EllaLink | Sines, Fortaleza | 5551 | 5900 | 1.06 | 55.5 | 59 |
| Grace Hopper | New York (Bellport), Bude | 5223 | 6250 | 1.2 | 52.2 | 62.5 |
| Dunant | Virginia Beach, Saint-Hilaire-de-Riez | 6006 | 6600 | 1.1 | 60.1 | 66 |
| MAREA | Virginia Beach, Bilbao | 6050 | 6605 | 1.09 | 60.5 | 66 |
| Southern Cross | Auckland, Spencer Beach | 7031 | 8000 | 1.14 | 70.3 | 80 |
| Unity | Chikura, Los Angeles | 8842 | 10000 | 1.13 | 88.4 | 100 |
| Curie | Los Angeles, Valparaíso | 8901 | 10476 | 1.18 | 89 | 104.8 |

So real cables are 4 to 30 % longer than the line the circle is made of. EXA Express measures 58.95 ms from New Jersey to London;
the straight line would be 56. The circle is the best case.

## what it can't do

- It measures *extra* delay. Your mouse, computer and screen have their own, which is in both versions and which no page can see.
  On a slow setup the same person may get another number.
- It is one kind of delay: a light that follows a hand. Clicking, typing, looking around in a game and hearing are other tests.
- 40 rounds are 40 rounds. The range is usually wide, about three to one from end to end. Two numbers close together are a tie, and the page says so.
- A finger covers what it drags. On a phone the light is larger and you watch its rim. Compare phones with phones.
- It can't stop somebody who opens the developer tools.
- Browsers that round their clock to more than 5 ms (Firefox with `resistFingerprinting`, Tor) are turned away, because small delays can't be made there.
- The circle is about things that ask the far end first: a game running on another computer, a remote desktop, a robot. A program that reacts by itself first can hide the trip.
- Tested with made-up hands, in headless browsers. No study with people yet.

## prior art

- [Latency Split Test](https://www.aperturegrille.com/software/) by Aperture Grille: a download, 16 rounds at a delay you set, then you go lower by hand.
- [Input lag AB test](https://forums.blurbusters.com/viewtopic.php?f=10&t=1134) on Blur Busters, 2014: a download, 25 rounds at a delay you set.
- Ng et al., *Designing for low-latency direct-touch input*, UIST 2012: people dragging a box under a finger told differences of 2 to 11 ms apart.
- [jsQuestPlus](https://github.com/kurokida/jsQuestPlus): QUEST+ as a JavaScript library. Not used here, but look at it if you need more than one kind of question.

I found no page that opens at once, finds the limit by itself, says how sure it is and turns it into a distance.

## numbers from elsewhere

- Light in fibre, about 200,000 km/s: [Optical fiber](https://en.wikipedia.org/wiki/Optical_fiber#Refractive_index)
- Nerves of the arm, 50 to 65 m/s, 60 used here: [Nerve conduction velocity](https://en.wikipedia.org/wiki/Nerve_conduction_velocity)
- Sound in air at 20 °C, 343 m/s: [Speed of sound](https://en.wikipedia.org/wiki/Speed_of_sound)
- Cables: the Wikipedia articles of [EXA Express](https://en.wikipedia.org/wiki/EXA_Express), [MAREA](https://en.wikipedia.org/wiki/MAREA), [EllaLink](https://en.wikipedia.org/wiki/EllaLink), [Southern Cross](https://en.wikipedia.org/wiki/Southern_Cross_Cable) and the others in the table
- Coast and cities: [Natural Earth](https://www.naturalearthdata.com), public domain. Time zones: [IANA](https://www.iana.org/time-zones), public domain

## run it

Open `index.html`. For the tests: `npm ci`, `npx playwright-core install`, `npm test`. `npm run one` puts everything into one html file.

## licence

MIT. The typeface is [Besley](https://github.com/indestructible-type/Besley) by Owen Earl, SIL Open Font License (`fonts/OFL.txt`).
