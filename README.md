# Zero Flight Sim

Fly an A6M2 Zero over a fictional Pacific archipelago. Take on three fighters and three moving destroyers in any order, then land on the carrier or the island runway.

## Play offline

Download [Zero.html](./Zero.html) using GitHub’s **Download raw file** button, then open the saved file in a WebGL-capable browser. Select **Start mission** or press **Space**. The game runs locally without a server, build step, or internet connection.

## First flight

Move the mouse toward a target. The blue ring shows where you want to fly, and the white crosshair shows where the guns point. Let the plane turn until the crosshair meets the green lead circle, then fire in short bursts to avoid overheating.

For a torpedo run, descend below 100 m, level the wings, and aim ahead of a moving ship. Press **B** to release and watch the tracking camera. You have five torpedoes per sortie. The loadout is fictional, and the flight physics are simplified for play.

## Controls

| Action | Input |
| --- | --- |
| Steer | Move mouse |
| Level out | X |
| Fire guns | Hold left mouse button or J |
| Release torpedo | B |
| Increase / decrease throttle | Scroll up / down or W / S |
| Pitch up / down | ↓ / ↑ |
| Bank left / right | ← / → |
| Rudder left / right | A / D |
| Toggle landing gear / flaps | G / F |
| Toggle landing guidance | L |
| Switch carrier / airstrip | T |
| Switch cockpit / chase camera | C |
| Toggle sound | M |
| Show controls | H |
| Start, pause, or resume | Space |
| Pause and release mouse | Esc |
| Restart mission | R |

On touchscreens, drag down to climb and use the on-screen buttons for throttle and weapons.

## Landing

1. Press **T** to choose the carrier or airstrip. Press **L** if guidance is hidden. Lowering the gear also opens guidance by default.
2. Approach from the south, heading north (000°). Follow the entry marker if you need to circle around.
3. Lower gear and flaps. Start near 30% throttle and adjust to hold **125–155 km/h**.
4. Follow the green gates down the 3° glide path to the amber touchdown marker. The V/S display shows current vertical speed followed by the suggested value. Negative values mean descent.
5. Keep the wings level and descend at less than 5 m/s at touchdown. Brakes engage automatically. If **GO AROUND** appears, climb and circle back for another approach.

## Development

Edit `Zero.html` and refresh the browser to test changes. The file contains the interface, flight model, procedural scenery, synthesized audio, and a bundled copy of Three.js. The Three.js MIT license notice is included in the file.
