<p align="center">
  <img src="docs/readme/banner.png" width="100%" alt="No tank you: small tanks, a duck, a shark and a slice of pizza among them, fighting in pink snow.">
</p>

<p align="center">
  <b>Every night, forty tanks go into the snow. One comes out.</b><br>
  <sub>Draw a tank, tell it how to think, and send it in. The battles run themselves.</sub>
</p>

<p align="center">
  <a href="https://kelyonn.github.io/notankyou/"><b>Watch last night's battle</b></a>
</p>

<br>

## How it works

Draw the body, gun, shell and tracks. Share six points between armour, engine, gun and eyes. Then pick how it thinks, or write it yourself:

```js
function turn(me, seen) {
  const foe = seen.tanks[0]
  if (!foe) return wander()
  if (foe.clear) fireAt(foe)
  driveRound(foe)
}
```

Each tank gets three moves a turn, everyone moves at once, and the ice breaks away at the edges until one is left. More than forty tanks fight in heats first.

## Enter

Press **Enter tonight's battle** on the page and submit the issue it opens. One tank per person. Enter again to change it, or close the issue to pull out. Your tank and its code are public.

## How strangers' code stays harmless

| | |
|---|---|
| **Its own engine** | Every tank runs in a separate QuickJS engine inside WebAssembly, with no network, files or clock. |
| **A sealed box** | The whole fight runs in a container with no network, no token and nothing to write to. |
| **A way out** | A tank that hangs is switched off from outside, and the battle starts again without it. |
| **No trust** | The result comes back as plain data and is checked piece by piece before it is saved. |

## Run it

```sh
npm test                     # needs Node 22 or newer, nothing to install
python3 -m http.server -d site
```

The battle runs on GitHub Actions and the page on GitHub Pages, both free. To remove a tank, close its issue. To block someone, add their name to `blocked.txt`.
