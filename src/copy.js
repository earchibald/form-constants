// Every word the rider reads. Nothing user-facing is written anywhere else.
// Limits (characters): VR labels 16, menu buttons 12, caption titles 28, caption and legend lines 45.
// {braces} are filled in with fill(). Act names and the title are unchanged from the first release.
export const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);

export const COPY = {
  title: 'Form Constants',
  acts: ['Ignition', 'Form Constants', 'Giant / Ant', 'Moiré Cathedral', 'Hopf', 'Descent', 'Stillness', 'Re-entry'],

  // index.html, for someone who may have no headset
  page: {
    intro: "A five-minute fly-through of tunnels, spirals, lattices and cobwebs: shapes the visual cortex makes on its own. Picture and music are generated live from a seed number, so every seed is a different ride.",
    need: "To ride in VR you need a Meta Quest 3, its web browser and both Touch controllers. Without a headset, you can watch it flat right here.",
    warning: "Contains strong motion, high speed, saturated colour and pulsing light. Anyone sensitive to flashing light or with photosensitive epilepsy must not ride. Sit down for the first ride, and stop if you feel unwell.",
    hint: "Pull the triggers to sing and surge, or hold a grip to bend the path ahead. The left menu button, or clicking both sticks together, opens the menu.",
    noHeadset: "VR is not available in this browser. Open the page in the Quest 3 browser to ride; here it plays flat, and you can drag to look around.",
    insecure: "This connection is not secure. VR only works from an https address or localhost.",
    refused: "The headset could not start VR: ",
    stats: "{frames} frames drawn, {late}% of them late, quality step {level} of 2.",
    enterVR: "Enter VR",
    watch: "Watch flat",
    pause: "Pause",
    resume: "Resume",
    newSeed: "New seed",
    controls: "Controls",
    sideBySide: "Side-by-side 3D",
    seed: "Seed",
  },
  desktopHelp: [
    "Mouse drag looks around; a click sends a wave of light.",
    "Hold Shift to surge ahead. Hold B to hold your breath.",
    "Space pauses. Left and right arrows skip four bars.",
    "N moves to the next act; P starts a new seed.",
    "T opens the controls; 3 toggles side-by-side 3D.",
    "A S D F G H J K tap loop notes; Backspace takes one back.",
  ],

  // Slider labels, keyed like KNOBS in ride.js (haptics and sync are new, and local to the device)
  knobs: {
    speed: "Speed",
    intensity: "Intensity",
    bend: "Path bend",
    symmetry: "Symmetry",
    hue: "Colour",
    eyeSplit: "Eye split",
    scale: "Body size shift",
    dust: "Dust",
    vignette: "Vignette",
    volume: "Volume",
    haptics: "Beat in hands",
    sync: "Sound sync",
  },

  // The menu in VR
  menu: {
    pause: "Pause",
    resume: "Resume",
    again: "Ride again",
    next: "Next act",
    seed: "New seed",
    legend: "Controls",
    back: "Back",
    close: "Close",
    leave: "Leave VR",
    endedTitle: "End of seed {seed}",
    legendTitle: "Controls",
    legendFoot: "Everything springs back when you let go.",
    behind: "The ride carries on behind the menu.",
  },

  // Controls page of the menu, and the README tables: [name, line]
  legend: {
    rTrigger: ["Sing in light", "Harder is louder; firm pull sends a wave"],
    rHeight: ["Note pitch", "High hand high note, always in key"],
    lTrigger: ["Surge", "Stretch ahead faster and open the bass"],
    grip: ["Grab the world", "Bend path and pitch; push out to widen"],
    bothGrips: ["Giant or ant", "Pull apart to stretch, push in to shrink"],
    lStickY: ["Density", "Busier or sparser music and wall relief"],
    lStickX: ["Helix twist", "Twist a helix and shift melody in key"],
    rStickX: ["Shift colour", "Shift the colours and the sound's tone"],
    rStickY: ["Lustre", "Metallic lustre and brightness of sound"],
    a: ["New seed", "Re-knit into a new world on the next bar"],
    b: ["Tap loop note", "Add a spark to the loop at hand height"],
    x: ["Next act", "Cue on the bar; press again to cancel"],
    y: ["Hold breath", "Hush the beat while held; let go to drop"],
    lClick: ["Undo loop note", "Undo last note; hold to clear the loop"],
    rClick: ["Keep colour", "Lock the colour you have bent to"],
    bothClicks: ["Menu fallback", "Open the menu if the menu button fails"],
    menuButton: ["Menu", "Open or close the menu without stopping"],
    handPinch: ["Wave of light", "Pinch, palm facing away, to send a wave"],
    handHold: ["Hand menu", "Pinch and hold still for the menu"],
    handTwo: ["Stretch space", "Two-hand pinch and pull stretches space"],
  },

  // Captions floating in the ride: a title line, then smaller lines
  captions: {
    start: ["Play the light", "Triggers sing and surge. Grip to bend.", "The left menu button opens the menu."],
    startFallback: "Press menu or both sticks for the menu.",       // replaces the last line until the menu button is known to work
    startHands: ["Play the light", "Pinch for light; hold a pinch for menu."],
    still: ["Nothing is moving.", "Keep looking at the centre."],
    armedNext: "Next act arrives on the bar.",
    armedSeed: "A new world arrives on the bar.",
    cancelled: "Cancelled.",
    breath: "Holding breath. Let go to drop.",
    loopCleared: "Loop cleared.",
    kept: "Colour kept.",
    end: ["End of seed {seed}", "Trigger rides again; A starts a new seed."],
    endHands: ["End of seed {seed}", "Pinch to ride again."],
  },

  // Left wrist: the ring of 16 loop steps
  wrist: {
    loop: "Loop",
    empty: "B taps a note in",
  },
};
