<div align="center">

<img src="app/icon.svg" width="76" alt="">

# OpenLumens

**Free projection mapping in your browser.**<br>
Fit video, photos and moving light onto walls, boxes and stages with any projector.

### [Open the app](https://clickstoggled.github.io/openlumens/)

[Download for Windows](https://github.com/ClicksToggled/openlumens/releases/latest/download/OpenLumens.exe) · [About and questions](https://clickstoggled.github.io/openlumens/about.html) · [MIT licence](LICENSE)

</div>

![The OpenLumens start screen: a stack of blocks lit by projected light, next to the words Make anything a screen](docs/start.png)

OpenLumens is a free, open source alternative to MadMapper for people who have one projector and want a result today. No watermark, no account, nothing to install. Use Chrome or Edge on a computer.

## Start in five steps

1. Connect the projector. On Windows, press **Windows + P** and choose **Extend**.
2. Open the app and press **New project**, then **Start projecting**, then **Fill the projector**.
3. Add a shape for each side of your object, or choose a ready-made layout.
4. Drag the corners onto the real object. Look at the object, not at the screen.
5. Click a picture, a video or an effect.

A short guide walks you through this the first time.

![The editor with the Stage layout: a flowing backdrop, two neon wings and a running banner](docs/editor.png)

## What it does

| | |
|---|---|
| **Shapes** | Rectangles, triangles, circles and your own outlines. Bend them around curved objects, and mask places that must stay dark. |
| **Things to show** | Photos, video, a camera, any open app window, words, a clock, a countdown and 21 moving effects. |
| **Layouts** | Wall, box, picture frame, window, three panels, stage, steps and round object. |
| **Scenes** | Save looks, fade between them, play them with keys 1 to 9 or by themselves. |
| **Music** | Shapes can follow a microphone or the computer's sound. |
| **Phone remote** | Scan a code and change scenes from anywhere in the room. |
| **Projector moved?** | Pull four corners once and every shape follows. |

## Is it the right one for you?

| Program | Price and licence | Choose it when |
|---|---|---|
| **OpenLumens** | Free, MIT | You have one projector and want something that opens in the browser |
| [MapMap](https://github.com/mapmapteam/mapmap) | Free, GPL-3.0 | You want an installed program, or control from other software over OSC |
| [Splash](https://splashmapper.xyz/) | Free, GPL-3.0 | You join several projectors into one picture |
| [MadMapper](https://madmapper.com/) | Paid; the [demo](https://docs.madmapper.com/madmapper/6/faqs) has a watermark and cannot save | You do professional shows with several projectors, DMX lights or lasers |

OpenLumens drives **one projector** and has no DMX, laser or edge blending.

## Use it without internet

**Web version:** open it once with internet. After that it also opens without.

**Windows program:** download [OpenLumens.exe](https://github.com/ClicksToggled/openlumens/releases/latest/download/OpenLumens.exe) and open it. It is one small file with nothing to install, and it uses the Edge or Chrome you already have.

The file is not signed, so Windows may show "Windows protected your PC". Choose **More info**, then **Run anyway**. If you prefer, read the code in `windows/` and build it yourself.

## Your files stay with you

Pictures, videos and projects are stored in your browser on your computer. Nothing is uploaded. **Save** makes one file with everything inside, to keep or to move to another computer.

The phone remote is off until you open it. It uses the free [PeerJS](https://peerjs.com) service so the phone and computer can find each other. Button presses and small scene pictures then go directly between them when the network allows it, and through a PeerJS relay when it does not.

## Good to know

- Chrome and Edge find the projector by themselves. In other browsers, drag the projector window over yourself; those are not tested.
- Some videos do not play in browsers. MP4 (H.264) and WebM work.
- Keep the OpenLumens window open while you project. Do not minimise it.

## Change it

There is nothing to build. The app is plain HTML, CSS and JavaScript in `app/`. Serve that folder with any small web server and open it:

```
npx serve app
```

To make the Windows program, run `windows\build.ps1` in PowerShell. It uses the compiler that is already part of Windows.

| File | What is in it |
|---|---|
| `geom.js` | perspective, bending and outlines |
| `render.js` | drawing on the graphics card |
| `effects.js` | the moving effects; add your own here |
| `media.js` | pictures, video, camera, words and sound |
| `layouts.js` | the ready-made layouts |
| `start.js` | the live picture on the start screen |
| `app.js`, `ui.js` | the screen and its controls |
| `remote.js`, `phone.js` | the phone remote |

## Licence

[MIT](LICENSE). See [CREDITS.md](CREDITS.md) for the projects it uses. OpenLumens is an independent project and is not connected to MadMapper, MapMap or Splash.
