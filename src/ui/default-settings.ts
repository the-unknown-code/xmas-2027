// The panel's values as exported on 17 December 2026 (12:47): the built-in defaults, applied on every visit — with
// or without ?debug, so production looks the same — before anything saved in this browser (which then overrides them).
// (The mood exported with them is applied through the mood preset: see backdrop/mood.ts.)
/* eslint-disable */
export const DEFAULT_SETTINGS: any = {
    "panel": {
        "controllers": {
            "Hide UI around the globe": true
        },
        "folders": {
            "🖼 Living favicon": {
                "controllers": {
                    "Frames a second": 12,
                    "Snowflake turns (turns a second)": 0.18
                },
                "folders": {}
            },
            "💾 Settings (save · copy · load)": {
                "controllers": {},
                "folders": {}
            },
            "⏱ Performance": {
                "controllers": {
                    "frames per second": 120,
                    "resolution scale": "100% · pixel ratio 1.00",
                    "quality tier": "WebGPU · 90k snow",
                    "adaptive resolution": true,
                    "adaptive: raised again no sooner than (s after lowering)": 30,
                    "pixel budget (megapixels; bigger windows drawn smaller)": 4,
                    "stepped down past lowest resolution (0 none · 1 backdrop ½ · 2 backdrop ⅓ + fewer flakes)": 0,
                    "backdrop: repainted every Nth frame": 3,
                    "test: act as a slow machine (ms of extra work a frame; ?slow=N)": 0,
                    "slow machine check in the preloader (on next load)": true,
                    "slow machine check: below this frame rate → low setting": 40,
                    "slow machine check: frames it times": 90,
                    "slow machine check: first seconds not counted": 1
                },
                "folders": {}
            },
            "🖱 Mouse trail": {
                "controllers": {
                    "trail on": true,
                    "length (points)": 20,
                    "thickness (px)": 12.5,
                    "follow speed": 0.55,
                    "curl / whip (0 = none)": 0.08,
                    "taper to the tail": 1.15,
                    "opacity": 0.85,
                    "draw a line on the globe": false,
                    "globe line: lasts (s, part 1)": 0.4,
                    "globe line: lasts (s, part 2)": 0.45,
                    "colour (gold, as the ribbons)": "#e3b04b"
                },
                "folders": {
                    "Sparks where a click is let go": {
                        "controllers": {
                            "on": true,
                            "sparks a burst": 70,
                            "how fast flung (px/s)": 760,
                            "burn for (s)": 1,
                            "fall (px/s²)": 420,
                            "air slows them": 2.8,
                            "size (px)": 2.6,
                            "flash at the point": 1,
                            "glow round each": 1.2
                        },
                        "folders": {}
                    }
                }
            },
            "🔊 Sound": {
                "controllers": {
                    "Scene music: fades in / out over (s)": 1,
                    "sound on": true,
                    "volume": 0.9,
                    "Music layer: volume (the films' songs)": 0.1,
                    "Music layer: while an ornament is pulled, drops to": 0.06,
                    "Oz music: which piece": "ballad"
                },
                "folders": {
                    "Mix: volume by kind": {
                        "controllers": {
                            "mix: music": 1,
                            "mix: wind and blizzard": 1,
                            "mix: globe (water, bubbles, knocks, taps)": 1,
                            "mix: ornaments and objects (clinks, chimes, elastic, finger on glass)": 1,
                            "mix: events (train steam, whistle, bell)": 1,
                            "mix: cues (Wonka chord and voice)": 1.1
                        },
                        "folders": {}
                    },
                    "Room": {
                        "controllers": {
                            "muffled (far off)": 0.45,
                            "room echo": 0.75,
                            "far layer (wind, blizzard, far whistle): how dark": 0.55,
                            "far layer: how deep in the echo": 0.6,
                            "everything under Santa's voice: dips to": 0.45,
                            "room hush": 0.3
                        },
                        "folders": {}
                    },
                    "Wind and snow": {
                        "controllers": {
                            "wind outside": 0.05,
                            "blizzard: snow hiss": 0.31,
                            "scene changed by a shake: swish and bells": 0.3
                        },
                        "folders": {}
                    },
                    "Globe and objects": {
                        "controllers": {
                            "water slosh": 0.04,
                            "bubbles": 0.31,
                            "globe landing (thud + glass)": 0.69,
                            "ornament elastic: stretch + boing": 0.24,
                            "ornament elastic: release boing ×": 0.34,
                            "finger on the glass: smear squeak": 0.04,
                            "Polar Express gifts: landing": 1,
                            "Oz emeralds: clinks": 1,
                            "Home Alone fan: whir": 0.18,
                            "baubles clinking": 0.21,
                            "letters stamped": 0.83
                        },
                        "folders": {}
                    },
                    "Note chimes come first (the tune)": {
                        "controllers": {
                            "everything else dips to (× its level) as a note rings": 0.45,
                            "…for (s)": 0.35,
                            "…and comes back over (s)": 0.3
                        },
                        "folders": {}
                    },
                    "Music memory": {
                        "controllers": {
                            "pieces kept opened (≈25 MB each)": 2,
                            "Safari: keep them all (its opening is slow)": true,
                            "films' music: fetched in the background from (s after the page opens)": 20
                        },
                        "folders": {}
                    },
                    "NeverEnding: candle 'pouff'": {
                        "controllers": {
                            "how loud (0 = none)": 0.9,
                            "how long (s)": 0.45,
                            "how bright (Hz)": 900
                        },
                        "folders": {}
                    },
                    "Globe moves (lift, spin): soft sounds": {
                        "controllers": {
                            "on": true,
                            "lift: how loud (air rising)": 0.22,
                            "lift: heard from (up speed)": 0.12,
                            "lift: fullest at (up speed)": 1.2,
                            "spin: how loud (liquid swish)": 0.18,
                            "spin: heard from (turns/s)": 0.15,
                            "spin: fullest at (turns/s)": 1.5
                        },
                        "folders": {}
                    }
                }
            },
            "🎥 Camera and 3D": {
                "controllers": {},
                "folders": {
                    "Camera": {
                        "controllers": {
                            "scroll to turn: amount per pixel": 0.0016,
                            "room kept each side of the globe (narrow windows)": 1.75,
                            "scroll to turn: easing (higher = snappier)": 1.8
                        },
                        "folders": {}
                    },
                    "3D glasses (anaglyph)": {
                        "controllers": {
                            "window shake toggles it: turns it takes": 4,
                            "window shake: each swing at least (px)": 40,
                            "window shake: within (s)": 1.2,
                            "3D glasses: depth strength": 0.4,
                            "3D: lift the darks (dark picture)": 0,
                            "3D: invert shift (swap red and cyan)": false,
                            "3D glasses: what sits on the screen (− nearer, + further)": -0.6,
                            "3D glasses: backdrop distance": 0.32
                        },
                        "folders": {
                            "Brave: shake the frame (drag the dark round the globe)": {
                                "controllers": {
                                    "on": true,
                                    "only in Brave (off: every browser, to try it)": true,
                                    "a drag counts as (× its px)": 1,
                                    "page jolts with it (× the drag)": 0.12,
                                    "jolt at most (px)": 14,
                                    "springs back (faster →)": 14
                                },
                                "folders": {}
                            }
                        }
                    }
                }
            },
            "🔮 Globe": {
                "controllers": {},
                "folders": {
                    "Glass scratches (mouse over the globe)": {
                        "controllers": {
                            "scratches on": true,
                            "a scratch every (travel, × radius)": 0.025,
                            "chance each time": 1,
                            "shortest (× radius)": 0.03,
                            "longest (× radius)": 0.11,
                            "how deep each is drawn": 0.47,
                            "how much light they catch": 0.32
                        },
                        "folders": {}
                    },
                    "Shake": {
                        "controllers": {
                            "swap scene on shake": true,
                            "swap threshold": 0.55,
                            "swap: flash brightness": 1.32,
                            "swap: flash fades in (s)": 0.9,
                            "swap: rim glows up as you shake (share of the flash)": 0.23,
                            "swap: flash only round the edge (1) … all over (0)": 0.84,
                            "turbulence (live)": 0.0019465855693194313,
                            "typical sink speed": "4.74 mm/s"
                        },
                        "folders": {}
                    },
                    "Hand (picking it up)": {
                        "controllers": {
                            "stiffness": 250,
                            "damping": 0.55,
                            "tilt stiffness": 90,
                            "tilt damping": 7,
                            "wrist twist": 0.22,
                            "lift when picked up": 0.015,
                            "furthest it goes sideways when shaken (units)": 0.9,
                            "furthest it goes up and down when shaken (units)": 1.8
                        },
                        "folders": {}
                    },
                    "Liquid": {
                        "controllers": {
                            "glycerin %": 50
                        },
                        "folders": {
                            "Turbulence and swirl": {
                                "controllers": {
                                    "shake → turbulence": 5e-06,
                                    "turbulence cap": 1.7,
                                    "calm-down length": 0.2,
                                    "final die-out (s)": 0.5866666666666667,
                                    "swirl strength": 0.08,
                                    "swirl detail": 1.2
                                },
                                "folders": {}
                            },
                            "Spin and slosh": {
                                "controllers": {
                                    "core spin-up (s)": 4.3328204824725125,
                                    "wall spin-up (s)": 0.27080128015453203,
                                    "spin → turbulence": 0.11,
                                    "shake → slosh (follows shake direction)": 1,
                                    "slosh duration (s)": 0.32,
                                    "shake → rotation": 0.039
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Flakes inside": {
                        "controllers": {},
                        "folders": {
                            "Weight": {
                                "controllers": {
                                    "weight: radius min (µm)": 65,
                                    "weight: radius max (µm)": 373,
                                    "density (kg/m³)": 1400
                                },
                                "folders": {}
                            },
                            "Amount and size": {
                                "controllers": {
                                    "amount": 0.1,
                                    "clear view of the figure: snow thinned in front": 0.75,
                                    "clear view: lane width (× radius)": 0.45,
                                    "clear view: starts this far in front (× radius)": 0.05,
                                    "size (largest)": 0.028,
                                    "smallest ÷ largest": 0.26,
                                    "size spread exponent": 1.1
                                },
                                "folders": {}
                            },
                            "Motion": {
                                "controllers": {
                                    "flutter": 0.66,
                                    "piece spin: max speed (rad/s)": 0.8,
                                    "piece flip: max speed (rad/s)": 1.2,
                                    "scatter (random walk)": 0.25,
                                    "scatter smoothness (s)": 0.15,
                                    "lift off the bed": 1.15,
                                    "shake moves all pieces together": 0.79,
                                    "stick to glass": 0.175
                                },
                                "folders": {}
                            },
                            "Puff on landing (the bed kicks up)": {
                                "controllers": {
                                    "on": true,
                                    "from how hard a landing (0 … 1)": 0.34,
                                    "share of the bed thrown up (hardest landing)": 0.21,
                                    "how high": 1,
                                    "flung out toward the glass": 0.15
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Water and bubbles": {
                        "controllers": {
                            "fill level (1 = full)": 0.69,
                            "water rocking speed (Hz)": 0.5,
                            "water rocking damping": 0.01,
                            "wave height on the surface": 0.074,
                            "ripple when stirred": 0.33,
                            "bubbles when shaken": 2.95,
                            "bubble size: smallest": 0.005,
                            "bubble size: largest": 0.017,
                            "bubble size: spread exponent": 0.4,
                            "air bubble size (full globe only)": 0.005
                        },
                        "folders": {
                            "Bubbles stuck to the glass (each scene its own)": {
                                "controllers": {
                                    "on": true,
                                    "how many: fewest": 6,
                                    "how many: most": 8,
                                    "size: the biggest (× radius)": 0.025,
                                    "how bright": 0.69,
                                    "a hard shake tears one free (chance)": 0.33,
                                    "a freed one climbs (radii a second)": 0.23
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Glass": {
                        "controllers": {},
                        "folders": {
                            "Refraction": {
                                "controllers": {
                                    "glass refraction (n−1)": 0.035,
                                    "glass refraction: extra at the rim": 0.19,
                                    "glass refraction: furthest it bends (of the screen)": 0.04,
                                    "backdrop refraction": 0.3,
                                    "backdrop distance": 7.4,
                                    "backdrop: lens strength (n−1)": 0.195
                                },
                                "folders": {}
                            },
                            "Light and darkness": {
                                "controllers": {
                                    "darkness inside globe": 0.75,
                                    "light spill at glass bottom": 1.02,
                                    "travelling light on the glass rim: strength": 0.54,
                                    "travelling light: speed (turns ↺ / ↻)": 0.13
                                },
                                "folders": {}
                            },
                            "Strokes and dirt": {
                                "controllers": {
                                    "drawn glass strokes": 1.78,
                                    "backlight strokes: strength": 0.36,
                                    "backlight strokes: count": 0.5,
                                    "wipe marks on glass": 0.08,
                                    "reflections: roughness and dirt": 0.75
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Base": {
                        "controllers": {
                            "base letters: ink reveal time (s)": 4.2,
                            "base: flat shading (face contrast)": 0.075,
                            "base: edge lines": 0.02
                        },
                        "folders": {}
                    },
                    "Christmas balls on the floor": {
                        "controllers": {
                            "bounce off the book stacks (NeverEnding)": 0.45,
                            "floor balls: tone of the faces": 0.085,
                            "floor balls: line on the edges": 0,
                            "floor balls: follow the pointer": 0.98,
                            "floor balls: how hard they fall": 14.1,
                            "floor balls: how soon they stop": 1.32
                        },
                        "folders": {}
                    },
                    "Fingerprints (where the globe is taken hold of)": {
                        "controllers": {
                            "on": true,
                            "how much they show": 0.09,
                            "one fingertip: size (of the radius)": 0.08,
                            "the hand: middle fingertip from the point (of the radius)": 0.36,
                            "ridges: finer →": 2.35,
                            "gone after (s)": 5
                        },
                        "folders": {}
                    }
                }
            },
            "🌲 Backdrop": {
                "controllers": {},
                "folders": {
                    "Layout and mist": {
                        "controllers": {
                            "backdrop seed": 51.241242514703714,
                            "backdrop swap: takes (s)": 3.2,
                            "front sequoias: darkness (share of their usual tone)": 0.55,
                            "film backdrop pieces: softness (atlas pixels; not ornaments, trees, sequoias)": 2,
                            "backdrop: mist between layers": 1,
                            "light pool height": 0.295
                        },
                        "folders": {}
                    },
                    "Sequoias": {
                        "controllers": {
                            "sequoias: how dark (lower = darker)": 0.45,
                            "sequoias: light in the mist behind them": 0.42,
                            "sequoias: thickness": 1.22
                        },
                        "folders": {}
                    },
                    "Note ornaments: the notes drawn on them (1, 2, 3 = the order)": {
                        "controllers": {
                            "notes: how bright (− = darker than the ball)": 1.6,
                            "how big (of the ball)": 1,
                            "glow round the notes": 0.5,
                            "halo round the ball": 0.9,
                            "the ball: size (× the others; on the next hanging)": 1.4
                        },
                        "folders": {}
                    },
                    "Moon": {
                        "controllers": {
                            "its ornament (a little moon): paler by": 0.69,
                            "its ornament (a little moon): craters": 3.2,
                            "its ornament (a little moon): size (× the others; on the next hanging)": 1.45,
                            "its ornament: biggest it may be (radius, of the screen height; on the next hanging)": 0.04,
                            "its ornament: brighter while the moon is in it": 0.8,
                            "its ornament: moonlit halo while the moon is in it": 0.28,
                            "moon drop: fall time (s)": 0.6,
                            "moon drop: squash and stretch": 0.35,
                            "moon ornament: how far to pull (screen heights)": 0.3,
                            "moon: left … right": -0.36,
                            "moon: height": 0.85,
                            "moon: size": 0.14,
                            "moon: distance (near … very far)": 0.15,
                            "moon: grey … white": 0.63,
                            "moon: mist round its rim": 1.2,
                            "moon: craters before the strike": 0.25,
                            "moon: glow on hover": 0.12,
                            "moonlight: strength": 0.42,
                            "moon up: whole picture brighter by": 0.3,
                            "moonlight: flicker": 0.82
                        },
                        "folders": {
                            "Moon pulled again: hauled back up": {
                                "controllers": {
                                    "1 anticipation: sinks for (s)": 0.42,
                                    "1 anticipation: how far down": 0.07,
                                    "1 anticipation: squashed wide": 0.25,
                                    "2 hold, trembling (s)": 0.12,
                                    "3 zip out: gone in (s)": 0.18,
                                    "3 zip out: most stretch (by speed)": 1.1
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Animals": {
                        "controllers": {
                            "animals: how often (0 = never)": 1,
                            "owl clicked: crouch before it goes (s)": 0.3,
                            "owl clicked: wingbeats a second": 4.5,
                            "owl clicked: how high it flies": 0.45,
                            "owl clicked: how far out it flies": 0.6,
                            "owl clicked: fade time (s)": 1.6,
                            "animals: size (smaller = further off)": 0.82,
                            "animals: out of focus": 0.005,
                            "train going by: the animals out run off or hide": true,
                            "train going by: they go this much faster (×)": 2.6,
                            "train going by: the owl flies off too": true
                        },
                        "folders": {}
                    },
                    "Hanging ornaments": {
                        "controllers": {
                            "hanging ornaments: how many carry a point, spike or beads": 0.16,
                            "ornament ropes: swing strength": 0.09,
                            "ornaments: react one after another (s)": 0.3,
                            "ornaments: each swung differently": 0.35,
                            "ornaments: come to rest (lower = swing longer)": 0.035,
                            "ornaments: swung by shaking the globe": 0.05,
                            "elastic rope: stretch on pull": 0.19,
                            "elastic rope: springiness": 174,
                            "note ornaments: stretch on pull": 0.065,
                            "note ornaments: springiness": 470,
                            "elastic rope: damping (low = bouncier)": 8.4,
                            "elastic rope: slack curl": 0.25,
                            "elastic rope: thins when stretched": 1,
                            "elastic rope: fling-away snap": 90,
                            "elastic rope: fly-away acceleration": 7,
                            "elastic rope: fly-away size": 1.4
                        },
                        "folders": {}
                    },
                    "Sleigh": {
                        "controllers": {
                            "sleigh: tone at its closest (0 = black)": 0.5,
                            "sleigh: smoke trail": 1,
                            "sleigh: seconds the smoke lasts": 2.6,
                            "sleigh: seconds to cross": 6,
                            "sleigh: strides per second": 2.65
                        },
                        "folders": {}
                    },
                    "Dust in the light pool (behind the globe)": {
                        "controllers": {
                            "on": true,
                            "how many motes": 17,
                            "mote size": 0.035,
                            "how bright": 0.51,
                            "drift (how fast they wander)": 0.065,
                            "a shake blows them out from the globe (×)": 1,
                            "pool: height": 0.18,
                            "pool: how far behind the globe": -1.51,
                            "pool: how far round the light falls": 1.35,
                            "pool: kept clear round the middle (hidden by the globe)": 0.85
                        },
                        "folders": {}
                    }
                }
            },
            "❄ Snow outside": {
                "controllers": {
                    "snowfall: comes this close to the lens (z)": 3,
                    "snowfall: amount (pieces)": 0.37,
                    "snowfall: near flakes as gentle as far (0 = true parallax)": 0.63
                },
                "folders": {
                    "Everyday snowfall": {
                        "controllers": {
                            "wind speed": 1.25,
                            "gusts": 0,
                            "fall speed": 0.85,
                            "weave": 1.33,
                            "streaks (drawn out along the wind)": 0.57,
                            "middle layer brightness": 0.38,
                            "far layer brightness": 0.5,
                            "snow outside: never darker than": 0.57,
                            "snow outside: motion blur at speed": 0.66,
                            "snow veils": 0.58,
                            "snow veils: size": 2.25,
                            "snow veils: clear air between (higher = fewer)": -0.21
                        },
                        "folders": {}
                    },
                    "Blizzards (gentle, a little different each launch)": {
                        "controllers": {
                            "blizzards now and then": true,
                            "blizzard: every (s) — from": 35,
                            "blizzard: every (s) — to": 45,
                            "blizzard: ornaments blown ×": 1,
                            "blizzard: balls on the floor rolled ×": 1,
                            "blizzard: differs per launch ±": 0.15
                        },
                        "folders": {
                            "Small": {
                                "controllers": {
                                    "small: wind added (u/s)": 1.6,
                                    "small: fall ×(1+…)": 0.4,
                                    "small: streaks ×(1+…)": 1.4,
                                    "small: weave ×(1+…) (−1 = none)": -0.6,
                                    "small: veils ×(1+…)": 1.5,
                                    "small: extra snow": 0.17,
                                    "small: seconds at its height": 2.5,
                                    "small: loudness": 0.31
                                },
                                "folders": {}
                            }
                        }
                    }
                }
            },
            "✨ Scenes and events": {
                "controllers": {
                    "Shake out of a film: each swing at least (px)": 30,
                    "Shake out of a film: swings back and forth": 2,
                    "Shake out of a film: within (s)": 1.2,
                    "Shake out of a film: white comes up in (s)": 0.08,
                    "Shake out of a film: white clears in (s)": 0.7,
                    "🏆 reveal everything: all films, all secrets, max points": false,
                    "Shake out of a film: each swing at least this fast (px/s)": 700
                },
                "folders": {
                    "Méliès: the print coloured by hand (E35)": {
                        "controllers": {
                            "how much colour": 0.75,
                            "comes in over (s)": 1.2,
                            "stays (s)": 4,
                            "goes over (s)": 2.5,
                            "colour blots: smaller ←→ bigger (more = smaller)": 2.4,
                            "the moon: how yellow": 0.8,
                            "blots creep": 0.03,
                            "wet edges: darker": 0.6,
                            "moon ornament → palette (live)": 0
                        },
                        "folders": {}
                    },
                    "🎨 Moon cord colours (after E35)": {
                        "controllers": {
                            "moon cord gives colours without E35 (no Méliès needed)": false
                        },
                        "folders": {
                            "Oz: the emeralds green": {
                                "controllers": {
                                    "how much green": 0.9,
                                    "comes in over (s)": 1.5,
                                    "green blots: more = smaller": 3,
                                    "wet edges: darker": 0.6
                                },
                                "folders": {}
                            },
                            "Nightmare: the ribbon red, the pumpkin orange": {
                                "controllers": {
                                    "how much colour": 0.9,
                                    "comes in over (s)": 1.5
                                },
                                "folders": {}
                            },
                            "Home Alone: the lights red, the windows yellow": {
                                "controllers": {
                                    "how much colour": 0.9,
                                    "comes in over (s)": 1.5
                                },
                                "folders": {}
                            },
                            "Willy Wonka: the bar, the ticket, the chocolate, the hat": {
                                "controllers": {
                                    "how much colour": 0.9,
                                    "comes in over (s)": 1.5
                                },
                                "folders": {}
                            },
                            "NeverEnding Story: the hourglass and the candles": {
                                "controllers": {
                                    "how much colour": 0.9,
                                    "comes in over (s)": 1.5
                                },
                                "folders": {}
                            },
                            "Polar Express: the ticket gold": {
                                "controllers": {
                                    "how much gold": 0.78,
                                    "comes in over (s)": 1.5,
                                    "gold blots: more = smaller": 2.1,
                                    "wet edges: darker": 0.25
                                },
                                "folders": {}
                            }
                        }
                    },
                    "Go to a scene": {
                        "controllers": {},
                        "folders": {}
                    },
                    "🎬 Film titles (first time a film scene is found)": {
                        "controllers": {
                            "Title style": "glass",
                            "Every time a scene comes (not only the first)": false,
                            "Shrinks from start to end (of its size)": 0.22,
                            "Letters imperfect (0 clean … 3 rough)": 0.3,
                            "Letter spacing (of the letter size)": 0.03,
                            "Line height (of the letter size)": 0.86,
                            "Strikes in over (s)": 2.75,
                            "Held once lit (s)": 1.1,
                            "Goes over (s)": 2.45,
                            "Size (of the screen)": 0.085,
                            "Up from the bottom": 0.125,
                            "Sparks a second": 305,
                            "Each film's own font (off = the house serif)": true,
                            "Its own font in capitals": false
                        },
                        "folders": {
                            "Reveal style (black → title → ink)": {
                                "controllers": {
                                    "flash: its white fades to black over (s, the title comes in meanwhile)": 0.8,
                                    "no flash: the old scene fades to black over (s)": 0.5,
                                    "title block: height (of the screen)": 0.3,
                                    "title: starts this big, settles to 1": 1.2,
                                    "film icon: height (of the block)": 0.16,
                                    "year: height (of the block)": 0.105,
                                    "gap: icon to title (of the block)": 0.145,
                                    "gap: title to year (of the block)": 0.01,
                                    "ink: starts opening at (s)": 2.9,
                                    "ink: clears the picture in (s)": 1.7,
                                    "ink: how ragged its edge": 1,
                                    "jingle: how loud": 0.7,
                                    "jingle: bells": 1,
                                    "jingle: warm chord under them": 0.6,
                                    "jingle: shimmer on top": 0.5,
                                    "film music: louder under the title (×)": 4,
                                    "film music: back to its own level over (s, once the scene is there)": 3,
                                    "jingle: the film's music held back under it for (s)": 1.2,
                                    "icon flare: brightness (0 = none)": 1.4,
                                    "icon flare: size (its streaks and glow)": 0.4,
                                    "icon flare: blooms at (s after the title starts)": 0.25,
                                    "icon flare: lasts (s)": 1.8,
                                    "title: goes over (s, as the ink opens)": 1,
                                    "title: starts going once the ink is this far open (0 … 1)": 0.35,
                                    "jingle: fairy dust (tiny glints)": 0.7,
                                    "jingle: how many glints": 70,
                                    "jingle: air rising with the sweep": 0.35
                                },
                                "folders": {
                                    "Ghost title (huge, faint, behind)": {
                                        "controllers": {
                                            "on": true,
                                            "letters' height (of the screen: 1 = top to bottom)": 1,
                                            "blur (of the screen height)": 0.009,
                                            "how visible": 0.02,
                                            "fades in over (s)": 0.9,
                                            "grows (bigger by this much a second: 0.06 = 6%)": 0.06,
                                            "fades as it grows (1 = gone once twice its size)": 1.6
                                        },
                                        "folders": {}
                                    }
                                }
                            },
                            "Title frame": {
                                "controllers": {
                                    "Page frame: width at rest (px)": 12,
                                    "Page frame: width while the bands are in (px)": 12,
                                    "Page frame: inner corners rounded (px)": 12,
                                    "Bars: height (of the screen)": 0.13,
                                    "Bars: come in over (s)": 0.45,
                                    "Silent beat before the title (s)": 0.5,
                                    "Bars: go over (s)": 0.7,
                                    "Picture dimmed while it is up": 0.35
                                },
                                "folders": {}
                            },
                            "Gold dust behind the title (on the black)": {
                                "controllers": {
                                    "on": true,
                                    "how many motes": 46,
                                    "size (px)": 1.8,
                                    "drift (px a second)": 14,
                                    "how much it shows": 0.55,
                                    "colour": "#e3b04b"
                                },
                                "folders": {}
                            },
                            "Glass style (breath on the glass)": {
                                "controllers": {
                                    "the breath comes over (s)": 1.35,
                                    "the title is written over (s)": 1.4,
                                    "then held (s)": 1.8,
                                    "the mist dries away over (s)": 2.1,
                                    "mist: opacity": 0.91,
                                    "mist: width round the ball (×1.5 rad)": 0.95,
                                    "mist: height round the ball (×1.5 rad)": 0.7,
                                    "letters wipe the mist clean (0 … 1)": 0.83,
                                    "mist: thicker in the middle (0 even … 1)": 0.74,
                                    "mist: blotchy (0 even … 1)": 1,
                                    "year: size (× the reveal style's)": 1.7,
                                    "title: half-width round the ball (rad)": 1.08,
                                    "title: above the ball's middle (rad)": 0.09
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🚂 The Polar Express": {
                        "controllers": {
                            "Knocks on the floor": 3,
                            "…within (s)": 2.5,
                            "Sideways ≤ × down": 0.5,
                            "Lift before knock": 0.08,
                            "train passing: ambience darker (how much)": 0.6,
                            "train passing: darker from (train clock, change at 6.7)": 1.2,
                            "train: windows burn (× white)": 3,
                            "train: window light spills round them": 1.8,
                            "Conductor's cap: size": 1.58,
                            "Trigger to scene change (s)": 2.5
                        },
                        "folders": {
                            "Nutcracker": {
                                "controllers": {
                                    "Left/right of the globe": -0.7,
                                    "Back/front of the globe": 2.77,
                                    "Height": 1.58,
                                    "Turn (°)": 23,
                                    "Brightness": 0.16,
                                    "Northern lights: always": 0.35,
                                    "Northern lights: brighten when a whistle blows": 1.4,
                                    "Northern lights: fade back over (s)": 2.5,
                                    "Nutcracker: Santa's line after it bursts (s)": 0.8,
                                    "Nutcracker: falls to pieces after this many walnuts (0 = never)": 10,
                                    "Nutcracker: pieces fly apart": 1,
                                    "Nutcracker: pieces bounce": 0.3,
                                    "Jaw snaps a minute": 12.5,
                                    "Walnuts: cracks until the gold bell": 3,
                                    "Walnuts: how hard the shell bursts": 1,
                                    "Walnuts: bounce (pieces and bell)": 0.45,
                                    "Gold bell: size": 1
                                },
                                "folders": {}
                            },
                            "Falling gifts": {
                                "controllers": {
                                    "Fewest": 6,
                                    "Most": 9,
                                    "Size (on next drop)": 2.3,
                                    "Brightness": 0.17,
                                    "Nearest to the globe": 1.6,
                                    "Farthest from the globe": 2.5,
                                    "Wait before the first (s)": 0.1,
                                    "Between them (s)": 0.1,
                                    "Fall from (height)": 3.5,
                                    "Gravity": 9.8,
                                    "Bounce": 0.3,
                                    "Grip on the floor": 0.55,
                                    "Pushed by the pointer": 1,
                                    "Weight of a Christmas ball to them": 0.6
                                },
                                "folders": {}
                            },
                            "Far train, steam and ticket": {
                                "controllers": {
                                    "Far train speed": 2,
                                    "Ground shake as it passes": 1,
                                    "Ground shake: the picture trembles (px)": 6,
                                    "Trees in the backdrop: bend after the train": 0.12,
                                    "Trees in the globe (the woods): bend after the train": 1,
                                    "Trees in the globe: how far they lean (rad)": 0.14,
                                    "Ground shake: broken glass on the floor hops": true,
                                    "Ground shake: broken glass hops this high (× the baubles)": 0.8,
                                    "Ground shake: broken glass hops this often (×)": 1,
                                    "Far train height": 0.14,
                                    "Far train size": 0.675,
                                    "Far train darkness (lower = darker)": 0.74,
                                    "Ticket foil, reflection": 0.95,
                                    "Ticket foil, holographic sheen": 0.09,
                                    "Ticket foil, highlights": 1.96,
                                    "Ticket foil, emboss (tiny normal map)": 0.17,
                                    "Steam thickness": 0.9,
                                    "Steam puff size": 1
                                },
                                "folders": {}
                            },
                            "Train passing: the dust it throws up": {
                                "controllers": {
                                    "how much": 1,
                                    "the gust: how fast it carries it": 1,
                                    "turbulence": 1,
                                    "mote size": 1.8,
                                    "streaked by its speed": 1,
                                    "glints as it turns": 1,
                                    "how bright": 0.7,
                                    "nearest (from the lens)": 0.25,
                                    "farthest": 3.2
                                },
                                "folders": {}
                            },
                            "Festoons of lights in the globe": {
                                "controllers": {
                                    "loops": 5,
                                    "lamps per loop": 17,
                                    "ring radius": 0.63,
                                    "height": 0.6,
                                    "sag": 0.16,
                                    "star size": 0.08
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🍫 Willy Wonka": {
                        "controllers": {
                            "tornado: Santa speaks after (s) — hints/wonka-tornado": 1.2,
                            "Times the three chimes are played in order": 3,
                            "melody played: rains gobstoppers for (s) before the change": 2.2,
                            "…meanwhile the picture shakes, up to (px)": 6,
                            "…and drifts out of focus, up to": 0.6,
                            "…and the swirl gathers, up to (× the arrival swirl)": 0.6,
                            "Each round of the chimes louder by (0.6 = +60%)": 0.6
                        },
                        "folders": {
                            "Lollipops round the globe": {
                                "controllers": {
                                    "lollipops: shown": true,
                                    "behind: how many": 5,
                                    "behind: how far out (× globe)": 1.97,
                                    "behind: arc round the back (°)": 123,
                                    "behind: pushed back by": 0.33,
                                    "behind: stick height": 1.26,
                                    "behind: swirl size": 0.42,
                                    "behind: how different from one another": 0.27,
                                    "behind: shuffle": 19,
                                    "front left: across": -2.21,
                                    "front left: toward us": 0.82,
                                    "front left: stick height": 0.96,
                                    "front left: swirl size (0 = none)": 0.42,
                                    "front right: across": 2.15,
                                    "front right: toward us": 0.15,
                                    "front right: stick height": 1.15,
                                    "front right: swirl size (0 = none)": 0.34,
                                    "lean": 0.11,
                                    "sway": 1.55,
                                    "swirls turning": 0.58,
                                    "drop in from the sky as the scene comes": true,
                                    "drop: first one after (s)": 0.6,
                                    "drop: one every (s)": 0.28,
                                    "drop: from how high (× radius)": 4.5,
                                    "drop: stick goes into the floor (× radius)": 0.05,
                                    "drop: quivers when it sticks": 1,
                                    "spiral: turns to the rim": 3.85,
                                    "spiral: arms": 2,
                                    "spiral: edge softness": 0.19,
                                    "reflection: highlight": 0.57,
                                    "reflection: highlight tightness": 32,
                                    "reflection: bright rim": 0.62,
                                    "reflection: in the floor": 0.36,
                                    "reflection: in the floor, fades over": 0.9,
                                    "colour: spiral light": "#d6d6d6",
                                    "colour: spiral dark": "#636363",
                                    "colour: sticks": "#d4d4d4"
                                },
                                "folders": {}
                            },
                            "Safe-door beside the globe (99 · 44 · 100)": {
                                "controllers": {
                                    "safe-door: shown": true,
                                    "safe-door: across (× globe)": -1.46,
                                    "safe-door: in front (× globe)": 1.66,
                                    "safe-door: size": 1.7,
                                    "safe-door: turned toward us": 0.51,
                                    "dial: scroll per number (px)": 86,
                                    "dial: drag per number (px)": 7,
                                    "door: opens after the last number (s)": 0.35,
                                    "door: stays open for (s)": 8,
                                    "Santa, as he appears: text": "Hello, my friend… the snow tastes of sugar in here.",
                                    "sweets: size (× a snow scrap)": 4.5,
                                    "sweets: how many (share of the snow)": 0.07,
                                    "silhouette: height (doorway = 0.86)": 0.675,
                                    "silhouette: across": 0.002,
                                    "silhouette: up": 0.042,
                                    "silhouette: blur (soft edge)": 0.0115,
                                    "colour: door boards": "#e5aeae",
                                    "colour: iron (frame, straps, curls)": "#9e9e9e",
                                    "colour: brass (rivets, rays, swirl, handle)": "#b5a1a1",
                                    "colour: steps": "#dfb4b4",
                                    "colour: dial face": "#e3e3e3",
                                    "colour: silhouette": "#e0e0e0",
                                    "colour: dial marks and numbers": "#ffffff",
                                    "colour: number in the middle": "#828282",
                                    "colour: light when it opens": "#ffffff",
                                    "dial: rest on a number to take it (s)": 0.75,
                                    "sweets: kept afloat, going round (0 = they settle)": 1,
                                    "sweets: how fast they go round": 0.22
                                },
                                "folders": {}
                            },
                            "Trigger caption": {
                                "controllers": {
                                    "Caption held (s)": 2.2,
                                    "Caption dust": 140,
                                    "Caption size": 1
                                },
                                "folders": {}
                            },
                            "Chocolate waterfall (behind the globe)": {
                                "controllers": {
                                    "pours: speed": 0.79,
                                    "sweets on the floor: hops a second (each, spouts from the fall)": 0.6,
                                    "sweets on the floor: how high they hop": 0.15,
                                    "pours faster in the Oompa tornado ×": 5,
                                    "fall: width (of the glass)": 1.1,
                                    "fall: lip height": 0.93,
                                    "fall: lands at": -0.55,
                                    "streaks: how many": 1.45,
                                    "edges: how much they wander": 0.65,
                                    "grey: the chocolate": 0.63,
                                    "grey: light running in it": 0.57,
                                    "grey: foam where it lands": 2.82,
                                    "grey: the rock behind": 0.84
                                },
                                "folders": {}
                            },
                            "Oompa tornado": {
                                "controllers": {
                                    "Speed round": 7,
                                    "Funnel width": 1,
                                    "Funnel height": 1,
                                    "Carried up": 1,
                                    "Tumbling": 1.6
                                },
                                "folders": {}
                            },
                            "Oompa Loompas, hat, bar, gobstoppers": {
                                "controllers": {
                                    "Top hat size": 1.37,
                                    "Top hat: round to the side (°, + right)": -27.5,
                                    "Top hat: tipped over more (°)": 6,
                                    "Top hat: turned (°)": 20,
                                    "Top hat: tipped back (°)": 4,
                                    "Chocolate bar size": 1.6,
                                    "Oompa Loompas": 7,
                                    "Oompa Loompa size": 0.26,
                                    "Oompa Loompa sway tempo (beats a minute)": 119,
                                    "Oompa Loompa inset from rim": 0.14,
                                    "Oompa Loompa depth (toward us)": 0.14,
                                    "Gobstoppers on the floor (next time)": 26,
                                    "Gobstoppers fall (× gravity)": 1,
                                    "Gobstopper size (next time)": 1.58
                                },
                                "folders": {}
                            },
                            "Wonka: the swirl as it comes in": {
                                "controllers": {
                                    "first time (film title): starts under the black this long before the ink (s)": 1,
                                    "on": true,
                                    "how far each ring twists": 0.45,
                                    "waves (rings across it)": 3.5,
                                    "how fast the waves run outward": 0.7,
                                    "how far out it goes": 1.94,
                                    "lasts (s)": 2.45,
                                    "starts closer by": 0.12
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🏚 Model House": {
                        "controllers": {
                            "house: size (rebuilds)": 1,
                            "hill: ground light under the house": 0.6,
                            "lawn band: height above the snow floor (rebuilds)": 0.06,
                            "hill: flat top where the house stands (rebuilds)": 0.55,
                            "house: leans (rebuilds)": 0.04,
                            "lawn band: white stripe width": 0.68,
                            "lawn band: stripes (rebuilds)": 42,
                            "walls and band: how light": 0.77,
                            "windows: how bright they burn": 2.45,
                            "knocks: most seconds between them": 3
                        },
                        "folders": {
                            "🎨 Colors": {
                                "controllers": {
                                    "walls": "#aba493",
                                    "roofs and spire": "#060606",
                                    "trim, frames, porch": "#dcdacf",
                                    "door": "#120f0c",
                                    "chimney, doorway": "#020203",
                                    "window light": "#ff8b1c",
                                    "hill moss": "#111609",
                                    "path": "#40311b",
                                    "tree and fence": "#050404",
                                    "band: light stripe": "#dedcd1",
                                    "band: dark stripe": "#020202"
                                },
                                "folders": {}
                            },
                            "😱 The house cowers (third knock)": {
                                "controllers": {
                                    "first light goes out (s)": 0.3,
                                    "seconds between lights": 0.2,
                                    "each stutters first (s)": 0.35,
                                    "door starts to open (s)": 0.7,
                                    "door: how far open": 1.3,
                                    "door: how slowly (s)": 1.6,
                                    "shiver": 0.012,
                                    "leans back": 0.06,
                                    "band: stripes creep a second": 1.4,
                                    "lights back, door slams (s)": 6,
                                    "band: black and white swap (times a second, 0 = off)": 10
                                },
                                "folders": {}
                            },
                            "🦘 Jump (second knock)": {
                                "controllers": {
                                    "how high": 0.15,
                                    "crouch before (s)": 0.32,
                                    "time in the air (s)": 0.5,
                                    "landing wobble (s)": 0.75,
                                    "squash (crouch and landing)": 0.24,
                                    "stretch (leaving and falling)": 0.28,
                                    "spire whips behind": 1.6,
                                    "poses a second (12 = stop motion, 0 = smooth)": 12,
                                    "lean (back crouching, forward in the air)": 0.1
                                },
                                "folders": {}
                            },
                            "🐍 Snakes (third knock)": {
                                "controllers": {
                                    "how many": 5,
                                    "room: how dark while they are out": 0.8,
                                    "room: darkening in and out (s)": 0.5,
                                    "picture: trembles while they are out (px)": 4,
                                    "balls on the floor: leap with fright (m/s)": 3.2,
                                    "each one's trip (s)": 4.2,
                                    "seconds between them": 0.35,
                                    "how far round the glass": 1.16,
                                    "times round": 1.7,
                                    "body length": 3.1,
                                    "thickness": 0.085,
                                    "rising and dipping": 0.22,
                                    "segments to a stripe": 4,
                                    "shadows on the wall": true,
                                    "shadows: how dark": 0.55,
                                    "shadows: lamp across": 0.9,
                                    "shadows: lamp height": -0.35,
                                    "shadows: lamp distance in front": 2.4,
                                    "shadows: wall distance behind": 3.2,
                                    "shadows: largest": 4,
                                    "sound: rattle": 0.35,
                                    "sound: low drone": 0.5,
                                    "sound: breaking the table": 0.7,
                                    "sound: silence after (s)": 1.4,
                                    "holes left in the table": true,
                                    "holes: size": 2.6,
                                    "holes: breaking open (s)": 0.22,
                                    "balls on the floor: tremble while they are out (0 = still)": 0.45
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🐺 Wolf howl": {
                        "controllers": {
                            "how loud": 0.41,
                            "how far off (duller)": 0,
                            "waver": 0
                        },
                        "folders": {}
                    },
                    "🎥 Rack focus (a film's scene comes in)": {
                        "controllers": {
                            "on": true,
                            "the picture starts this much closer": 0.15,
                            "…and eases back over (s)": 2.5,
                            "how soft, at most": 0.9,
                            "room: how soft once the focus is on the globe": 0.55,
                            "globe soft before the pull (s)": 0.25,
                            "the pull (s)": 1.3,
                            "room stays soft (s)": 1.1,
                            "room sharpens again (s)": 1.4,
                            "blur reads (focus; lens rain and tornado: 2 fewer; next visit)": 7,
                            "blur pattern turned pixel to pixel (0 = banded)": 1
                        },
                        "folders": {}
                    },
                    "🎀 Hint ribbon (round what can be touched)": {
                        "controllers": {
                            "break the glass (E05, E06, E30): zig-zag over the globe — strokes": 12,
                            "zig-zag: slant of each stroke": 0.45,
                            "zig-zag: size (× the glass)": 1.03,
                            "zig-zag: takes (s)": 4,
                            "on": true,
                            "every (s) — from": 5.4,
                            "every (s) — to": 8.5,
                            "first one after the scene comes (s)": 2.5,
                            "each runs for (s)": 3.95,
                            "size (× the thing)": 2,
                            "times round": 2.65,
                            "curl: flat … round": 0.74,
                            "flight: comes from / goes to this far off (× size)": 9,
                            "flight: share spent coming in (and going out)": 0.32,
                            "flight: how wide it bows": 1.59,
                            "fades in along the way in, out along the way out (of the way)": 0.9,
                            "thin at its far ends (× its thickness round the thing)": 0.15,
                            "strands": 2,
                            "delay between strands (s)": 0.45,
                            "lit at once (of each strand)": 0.38,
                            "thickness round the thing (px)": 2,
                            "glow behind": 1.05,
                            "sound: how loud": 0.8,
                            "sound: how high it glitters": 1.96,
                            "round the base (Oz, the lesson's turn): ring flat … round": 0.2,
                            "round the base: ring size (× the base)": 1.95,
                            "round the base: shows behind the base (0 hidden … 1 all)": 0.08,
                            "rising round the globe (lift hints): each turn flat … round": 0.22,
                            "rising round the globe: size (× the globe)": 1.4,
                            "rising round the globe: times round on the way up": 3,
                            "shake the window (E02, E03, E18, E28): round the window edges — in from the edge (px)": 14,
                            "window edges: corner rounding (px)": 18,
                            "window edges: times round": 1.15,
                            "window edges: takes (s)": 3.6,
                            "window edges: the picture shakes with it (px, 0 = still)": 7,
                            "window edges: shakes for (s)": 1.4,
                            "window edges: shake starts after (s)": 0.4,
                            "lighthouse pirates (E08): across the globe, left to right — its wave (px)": 18,
                            "across the globe: takes (s)": 2.4,
                            "across the globe: the globe jolts (globe units)": 0.03,
                            "across the globe: jolt lasts (s)": 0.9,
                            "emeralds (Oz): hop from stone to stone — leap height (px)": 90,
                            "emeralds: curl round each stone (× the stone)": 2.2,
                            "emeralds: whole hop takes (s)": 3.4,
                            "colour (gold, as the clock’s)": "#e3b04b",
                            "also on its own, at random (off: only with the riddle at the foot)": false
                        },
                        "folders": {
                            "The globe answers it (seen only, silent)": {
                                "controllers": {
                                    "on": true,
                                    "from below: hops (globe units high)": 0.12,
                                    "from below: hop lasts (s)": 0.75,
                                    "from below: hops once the ribbon is this far up (0 = as it arrives … 1 = at the top)": 0.55,
                                    "round the base: one whole turn in (s)": 1.8,
                                    "starts once the ribbon touches it, + this (s)": 0
                                },
                                "folders": {}
                            }
                        }
                    },
                    "📖 The NeverEnding Story": {
                        "controllers": {
                            "Santa's 'is this a dream?' after the scene comes (s)": 1.5,
                            "tornado: fallen books it takes up": 18
                        },
                        "folders": {
                            "∞ sign on the glass": {
                                "controllers": {
                                    "White smoke in the globe while it is written": 1,
                                    "Width": 1.8,
                                    "Finger line width": 0.025,
                                    "Unsteady hand": 0.27,
                                    "Brightness": 1,
                                    "Glow (px)": 16.5,
                                    "Drawing time (s)": 5,
                                    "Held drawn before the flash (s)": 0.5,
                                    "Up/down on the glass": -0.11,
                                    "Points it is drawn with (on next show)": 900,
                                    "Point size (of the line width)": 0.5,
                                    "Solid fill under the points": 0.35,
                                    "Dust motes a second": 70
                                },
                                "folders": {}
                            },
                            "∞ recognition": {
                                "controllers": {
                                    "Seconds of drawing looked at": 2.6,
                                    "Smallest loop (radii)": 0.08,
                                    "Loops may differ ×": 2.4,
                                    "Lying flat ×": 1.2,
                                    "Closing distance (radii)": 0.31,
                                    "Corner limit (°, higher = more forgiving)": 70,
                                    "Shape tolerance (higher = more forgiving)": 0.25
                                },
                                "folders": {}
                            },
                            "Pop-up book (in the globe)": {
                                "controllers": {
                                    "size": 1.78,
                                    "colour of the pages": "#cfcfcf",
                                    "colour of the paper world": "#c9c9c9",
                                    "turn (°)": 3,
                                    "tilted toward us (°)": 3,
                                    "left / right in the globe": 0,
                                    "back / front in the globe": 0.055,
                                    "waits (s) before it opens, once the scene comes": 1.2,
                                    "takes (s) to open": 6,
                                    "paper world: how tall it stands": 1,
                                    "letters drifting up out of it": 18
                                },
                                "folders": {}
                            },
                            "Paper dragon (flying round the book)": {
                                "controllers": {
                                    "size": 0.185,
                                    "seconds for a lap": 14,
                                    "circle: how wide": 0.85,
                                    "circle: how deep": 0.6,
                                    "height above the pages": 0.7,
                                    "rises and dips": 0.08,
                                    "banks into the turn (°)": 18,
                                    "paper brightness": 0.6,
                                    "takes (s) to rise out of the book": 3
                                },
                                "folders": {}
                            },
                            "Library (round the globe)": {
                                "controllers": {
                                    "bookcases: how far back (× globe)": 2.18,
                                    "bookcases: height, all (× globe)": 3.65,
                                    "candle: across (× globe)": -1.05,
                                    "paper cloud: hanging from the top of the globe": true,
                                    "paper cloud: size (globe radius = 1)": 0.41,
                                    "paper cloud: where the threads are tied (height)": 0.72,
                                    "paper cloud: thread length": 0.2,
                                    "paper cloud: across": 0.13,
                                    "paper cloud: in front": 0.28,
                                    "paper cloud: how much it sways": 1.55,
                                    "paper cloud: how much it turns on its threads": 0.45,
                                    "candle: forward (× globe)": 0.95,
                                    "candle: size": 1.4,
                                    "book stacks, ladder, stool, pages: size (0 = none)": 1.41,
                                    "candle: flame brightness": 0.89,
                                    "candles out (the drop): the room looks darker by (0.4 = 40%)": 0.4,
                                    "books fall: lift the globe at least this high, then drop it": 0.4,
                                    "books fall: how many of the loose ones (at the hardest drop)": 0.82
                                },
                                "folders": {
                                    "candles out: their smoke": {
                                        "controllers": {
                                            "on": true,
                                            "lasts (s)": 3.5,
                                            "rises (of its column a second)": 0.55,
                                            "how much it shows": 0.7,
                                            "how much it curls": 1,
                                            "width": 1
                                        },
                                        "folders": {}
                                    },
                                    "Bookcase 1 (tall, left)": {
                                        "controllers": {
                                            "left / right (× globe)": -1.54,
                                            "back / front (× globe)": 0.35,
                                            "turn": 0.3,
                                            "height": 0.77,
                                            "width": 1.34
                                        },
                                        "folders": {}
                                    },
                                    "Bookcase 2 (low, behind right)": {
                                        "controllers": {
                                            "left / right (× globe)": 1.54,
                                            "back / front (× globe)": -0.25,
                                            "turn": -0.12,
                                            "height": 0.8,
                                            "width": 1.25
                                        },
                                        "folders": {}
                                    },
                                    "things hop as the globe is set down": {
                                        "controllers": {
                                            "on": true,
                                            "from a lift of": 0.25,
                                            "highest hop at a lift of": 1.6,
                                            "how high then (× globe radius)": 0.06,
                                            "how long (s)": 0.3,
                                            "not all at once (s)": 0.08
                                        },
                                        "folders": {}
                                    }
                                }
                            },
                            "Ladder (leaning on a bookcase)": {
                                "controllers": {
                                    "leans on bookcase (0 tall left, 1 low right)": 0,
                                    "along its front (left … right)": -0.7,
                                    "height (× the bookcase)": 0.88,
                                    "leans back (°)": 23.5
                                },
                                "folders": {}
                            },
                            "Hourglass (on the floor)": {
                                "controllers": {
                                    "left / right (× globe)": 0.97,
                                    "back / front (× globe)": 2,
                                    "size": 0.83,
                                    "sand runs through in (s, once)": 60,
                                    "glass: milkiness (0 = fully clear)": 0.07,
                                    "glass: bends what is behind it": 0.011,
                                    "glass: frost at its edges": 0.18,
                                    "glass: tint": "#f0f0f0",
                                    "wood: tone": 0.37,
                                    "wood: reflectivity (polish)": 0.24,
                                    "wood: gloss (sharper highlight)": 50,
                                    "sand: tone": 0.83,
                                    "glass: shine at its edges": 0.51
                                },
                                "folders": {}
                            },
                            "Origami frog (hopping in front)": {
                                "controllers": {
                                    "in front of the globe (× globe)": 2.5,
                                    "how far it goes each way (× globe)": 1.46,
                                    "size": 0.28,
                                    "hop: how long (× globe)": 0.47,
                                    "hop: how high (× globe)": 0.28,
                                    "waits between hops (s)": 0.7,
                                    "paper brightness": 0.1
                                },
                                "folders": {}
                            },
                            "Frog in Oz (only after this scene's tornado)": {
                                "controllers": {
                                    "paper brightness, extra (Oz's floor is darker)": 0.35
                                },
                                "folders": {}
                            },
                            "Dream edge (the frame ripples)": {
                                "controllers": {
                                    "strength": 1,
                                    "starts this far from the middle (dream 2)": 0.31,
                                    "how far it melts the picture (dream 2)": 0.003,
                                    "pale haze in it (dream 2)": 0.38
                                },
                                "folders": {}
                            },
                            "Light from above (on the globe)": {
                                "controllers": {
                                    "strength": 2.2,
                                    "width": 0.76,
                                    "starts at height": 5.3,
                                    "fades out above the globe's middle": 0.55
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🎩 Tin Man (Oz)": {
                        "controllers": {
                            "How many": 1,
                            "Size (the nearest)": 0.12,
                            "Height in the sky": 0.68,
                            "Drift (widths a second)": 0.012,
                            "Bob": 0.011,
                            "Tone (of the mist)": 0.8,
                            "Tin Man heart: height up the chest": 0.235,
                            "Tin Man heart: round from the middle (°)": 2,
                            "Tin Man heart: size": 1.15,
                            "Witch's hat: size": 1.14,
                            "Witch's hat: round to the side (°, + right)": 0.5,
                            "Witch's hat: tipped over more (°)": -1,
                            "Witch's hat: turned (°)": -24,
                            "Witch's hat: tipped back (°)": 0
                        },
                        "folders": {
                            "Falling emeralds": {
                                "controllers": {
                                    "Fewest": 39,
                                    "Most": 23,
                                    "Shower: stones taken up to bring it (the same one again counts)": 10,
                                    "Shower: how many more fall": 50,
                                    "Shower: seconds between them": 0.05,
                                    "Size (on next drop)": 3.9,
                                    "Brightness": 0.27,
                                    "Nearest to the globe": 1.3,
                                    "Farthest from the globe": 3,
                                    "Wait before the first (s)": 0.1,
                                    "Between them (s)": 0.015,
                                    "Fall from (height)": 4,
                                    "Gravity": 9.8,
                                    "Bounce": 0.15,
                                    "Grip on the floor": 0.45,
                                    "Pushed by the pointer": 1,
                                    "Weight of a Christmas ball to them": 0.6,
                                    "Fire: rainbow in the facets": 1,
                                    "Faces seen inside the stone": 0.7,
                                    "Facet edges catching the light": 0.6,
                                    "Darker stones: how many (share)": 0.4,
                                    "Darker stones: how much darker": 0.15,
                                    "Flares: brightness": 0.55,
                                    "Flares: size (× the stone)": 3.5,
                                    "Flares: how squarely a facet must face us (higher = rarer)": 16
                                },
                                "folders": {}
                            },
                            "Brick road on the floor": {
                                "controllers": {
                                    "Brick length (across)": 0.19,
                                    "Brick depth (along)": 0.25,
                                    "Brick height": 0.016,
                                    "Mortar gap": 0.002,
                                    "Laid unevenly (up and down)": 0.022,
                                    "Tipped": 0.044,
                                    "Left clear round the base": 1.14,
                                    "Yellow (0 grey … 1)": 0.51,
                                    "Each brick its own tone": 0.42,
                                    "Brightness": 1.55
                                },
                                "folders": {}
                            },
                            "Balloon stripes on the glass": {
                                "controllers": {
                                    "Stripes (lit ones; a dark one after each)": 13,
                                    "Lit stripe width (of each pair)": 0.5,
                                    "Lit tone": 0.38,
                                    "Dark tone": 0.1,
                                    "Edge softness": 0.01,
                                    "Turning (turns a second)": 0.01,
                                    "Lean as they run up": 0
                                },
                                "folders": {}
                            },
                            "Tornado → Oz (scroll sideways)": {
                                "controllers": {
                                    "set down after the tornado: the picture shakes (px)": 9,
                                    "set down: turns on to face us once the spin drops below (rad/s)": 1.2,
                                    "set down: shake lasts (s)": 0.9,
                                    "spinning toward it: the globe rises off the floor (how high)": 0.18,
                                    "spinning toward it: the globe trembles": 0.012,
                                    "tornado: the globe carried up before the change (how high)": 0.8,
                                    "tornado: carried up from (s)": 2.4,
                                    "tornado: spin for (s)": 2.5,
                                    "tornado: at least this fast (turns a second)": 0.6,
                                    "globe turning now": "0.00 turns/s · fast for 0.0 s",
                                    "tornado: settle after (s)": 2.6,
                                    "tornado: how hard things fall": 7,
                                    "tornado: globe bounce": 0.3
                                },
                                "folders": {
                                    "Tornado: the broken glass on the floor": {
                                        "controllers": {
                                            "whirled up by the tornado": true,
                                            "whirl round": 4,
                                            "lift": 7,
                                            "pulled in toward the globe": 2.2,
                                            "air drag": 1.4,
                                            "how fast they leave the floor": 2.5,
                                            "highest they go (× radius above centre)": 1.3
                                        },
                                        "folders": {}
                                    },
                                    "Tornado: the camera": {
                                        "controllers": {
                                            "on": true,
                                            "pushes in on the globe (× closer)": 0.12,
                                            "shake: side to side, up and down": 0.006,
                                            "shake: roll": 0.01,
                                            "shake: how fast": 5,
                                            "motion blur (× the shake)": 1.5,
                                            "motion blur toward the globe": 0.025
                                        },
                                        "folders": {}
                                    },
                                    "Tin Man (material)": {
                                        "controllers": {
                                            "Tin Man: opens his mouth about every (s, 0 = never)": 5,
                                            "Tin Man: mouth opens how wide": 1.6,
                                            "Tin Man: reflection": 0.63,
                                            "Tin Man: dull grey under it": 0.14,
                                            "Tin Man: brightness": 0.81,
                                            "Tin Man: highlights": 0.75,
                                            "Tin Man: dents": 0.85,
                                            "Tin Man: brushed streaks": 1.24,
                                            "Tin Man: tarnish": 0.49
                                        },
                                        "folders": {}
                                    }
                                }
                            }
                        }
                    },
                    "🌙 Méliès (Le Voyage)": {
                        "controllers": {},
                        "folders": {
                            "Moon rocket (hold the moon)": {
                                "controllers": {},
                                "folders": {
                                    "Sounds": {
                                        "controllers": {
                                            "launch: how loud": 0.8,
                                            "hits the moon: how loud": 0.9
                                        },
                                        "folders": {}
                                    },
                                    "Rocket and launch": {
                                        "controllers": {
                                            "rocket: position along its ramp": 0.055,
                                            "launch: seconds to hold on the moon": 2.6,
                                            "blast: strength": 5.1,
                                            "blast: area (width and height)": 0.76,
                                            "blast: reach along the ground": 0.63,
                                            "blast: carries the snow round the globe": 0.22
                                        },
                                        "folders": {}
                                    },
                                    "While the moon is held": {
                                        "controllers": {
                                            "moon held: light behind it": 0.06,
                                            "moon held: flicker over the whole picture": 1.05,
                                            "moon held: how late the storm comes on": 4,
                                            "moon held: wind speed": 2.5,
                                            "moon held: gusts": 0,
                                            "moon held: fall speed": 1.35,
                                            "moon held: weave": 1.33,
                                            "moon held: streaks": 1.09,
                                            "moon held: snow veils": 0.49
                                        },
                                        "folders": {}
                                    },
                                    "Moon floor (craters on the ground)": {
                                        "controllers": {
                                            "big craters: how many across": 0.8,
                                            "small craters: how many across": 2.6,
                                            "bowls: how deep": 0.6,
                                            "places with no crater": 0.35,
                                            "rims: how high": 0.15,
                                            "lit walls: light of their own (dark foreground)": 0.25,
                                            "moon floor: paler than snow by": 0.12
                                        },
                                        "folders": {}
                                    },
                                    "Capsule and struck moon": {
                                        "controllers": {
                                            "capsule in flight: black … grey": 0.004,
                                            "capsule: seconds to reach the moon": 0.85,
                                            "capsule strikes: shake of the picture": 1,
                                            "struck moon: seconds to reveal": 1,
                                            "struck moon: flat (as painted … two tones)": 0.85,
                                            "struck moon: out of focus": 1.95,
                                            "struck moon: grey of the darks": 0.245,
                                            "struck moon: grey of the lights": 0.66
                                        },
                                        "folders": {}
                                    },
                                    "Film frame and title": {
                                        "controllers": {
                                            "film frames: seconds to grow in": 1.6,
                                            "film frame: size": 1.38,
                                            "film frame: layers": 10,
                                            "film frame: distance between layers": 0.132,
                                            "film frame: card brightness (0 = black)": 0,
                                            "film frame: drawn line, width": 0,
                                            "film frame: drawn line, black … white": 0,
                                            "film frame: weave and flicker": 0,
                                            "film title: seconds to arrive": 2.4,
                                            "film title: height": 0.51,
                                            "film title: layers": 3,
                                            "film title: distance between layers": 0.016
                                        },
                                        "folders": {}
                                    }
                                }
                            }
                        }
                    },
                    "🏠 Home Alone · Scrooge": {
                        "controllers": {
                            "Home Alone: seconds away from the tab (from the House only)": 2,
                            "Home Alone battle plan: left edge": 0,
                            "Home Alone battle plan: right edge": 1,
                            "Home Alone battle plan: bottom": -0.61,
                            "Home Alone battle plan: top": 1,
                            "Home Alone battle plan: paint lightness (0 black)": 0,
                            "Home Alone battle plan: paper cut away above (lightness)": 0.8,
                            "Home Alone fan: wind width (× its cage)": 1.2,
                            "Home Alone feathers: how many (next time)": 476,
                            "Home Alone feathers: start falling after (s, next time)": 0.2,
                            "Home Alone feathers: smallest size": 1.6,
                            "Home Alone feathers: biggest size": 3.2,
                            "Home Alone feathers: falling speed": 0.51,
                            "Home Alone feathers: sway as they fall": 1.35,
                            "Home Alone fan: side": -2.12,
                            "Home Alone fan: forward / back": 0.45,
                            "Home Alone fan: size": 4.28,
                            "Home Alone fan clicked while feathers fall: Santa sneezes after (s)": 0.5,
                            "Home Alone: Santa sneezes at most once every (s)": 8,
                            "Home Alone fan: head swings each way (°)": 20,
                            "Home Alone fan: how hard it blows": 6.55,
                            "Home Alone fan: how far its wind reaches": 4.6,
                            "Paint cans: where they hang (share of the screen, from the top)": 0.25,
                            "Paint cans: how loud they clang together": 0.7,
                            "Paint cans: how long they take to swing down into the picture (s)": 0.9,
                            "Paint cans: right one let go later (s)": 0.15,
                            "Paint cans: swing high enough to knock together": true,
                            "Paint cans: how far past the middle they would swing (°)": 25,
                            "Paint cans: gap from the glass edge at rest": 0.12,
                            "Paint cans: how far behind the glass they swing (clear of it)": 0.1,
                            "Paint cans: window shake, each swing at least (px)": 18,
                            "Paint cans: window shake, turns it takes": 3,
                            "Paint cans: start of the swing, out to the side (°)": 30,
                            "Paint cans: rope length": 1,
                            "Paint cans: size": 2.15,
                            "Paint cans: bounce off each other": 0.4,
                            "Paint cans: swing dies away": 0.18,
                            "Home Alone: rooms along each floor (each ≤ 2 windows) ": 4,
                            "Home Alone: how often a room's guest changes": 0.05,
                            "Home Alone: shadow darkness": 0.89,
                            "Home Alone: how brisk they are": 1.25,
                            "The House: size (next time it is built)": 1.73,
                            "The House: forward / back (next time)": -0.08,
                            "The House: share of lights lit (next time)": 1,
                            "Scrooge: idle smoke visit no.": 3
                        },
                        "folders": {
                            "Character beats": {
                                "controllers": {
                                    "House lights: first one after (s)": 0.9,
                                    "House lights: all on within (s)": 2.4,
                                    "House lights: each flickers for (s)": 0.35,
                                    "House lights: unlit window glow": 0.05,
                                    "House notices: window goes dark after shake (s)": 0.5,
                                    "House notices: dark for (s)": 1.4,
                                    "House chimney: smoke": 0.5,
                                    "House chimney: smoke rises": 0.42,
                                    "House chimney: curled by the liquid": 1,
                                    "House chimney: puff size": 0.05,
                                    "Conductor cap clicked: jump height": 1.05,
                                    "Conductor cap clicked: in the air (s)": 1.1,
                                    "Conductor cap clicked: crouch (s)": 0.16,
                                    "Conductor cap clicked: somersaults": 1,
                                    "Woods shaken: trees sway by": 0.05,
                                    "Woods shaken: sway speed ×": 1,
                                    "Woods shaken: settles (0 rings … 1 none)": 0.12,
                                    "Breathing: scenes never quite still": true,
                                    "Breathing: swell": 0.01,
                                    "Landing: squash": 0.12,
                                    "Landing: spring speed": 38,
                                    "Landing: settles (0 rings … 1 none)": 0.32,
                                    "Landing: base flexes ×": 1.8,
                                    "Rocket engine: first puff at (of the hold)": 0.08,
                                    "Rocket engine: coughs until": 0.55,
                                    "Rocket engine: full roar at": 0.9,
                                    "Rocket engine: puffs a second": 2.2
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🖼 Film backdrop sprites": {
                        "controllers": {
                            "Size": 1.48,
                            "Old West (88): its own size ×": 1.21,
                            "Old West (88): front tone": 0.26,
                            "Old West (88): middle tone": 0.54,
                            "Old West (88): back tone": 0.85,
                            "Halloween hills: their own size ×": 1.1,
                            "Halloween hills: front tone": 0.05,
                            "Halloween hills: middle tone": 0.18,
                            "Halloween hills: back tone": 0.4,
                            "Feet sunk into the snow": 0.012,
                            "Clear middle": 0.01,
                            "Blur": 1.5,
                            "front (darkest): size from (×)": 0.5,
                            "front (darkest): size to (×)": 1,
                            "front (darkest): tone": 0.8,
                            "middle: size from (×)": 0.75,
                            "middle: size to (×)": 1.76,
                            "middle: tone": 0.87,
                            "back (palest): size from (×)": 1.5,
                            "back (palest): size to (×)": 3,
                            "back (palest): tone": 0.94
                        },
                        "folders": {}
                    },
                    "Eyes in the fog": {
                        "controllers": {
                            "eyes on far trees: lift above the tree": 0.285,
                            "eyes caught: scene brightness": 0.4,
                            "eyes caught: backdrop darker than the rest": 0.7,
                            "eyes caught: eyes follow the pointer": 0.04
                        },
                        "folders": {}
                    },
                    "Idle smoke (after stillness)": {
                        "controllers": {
                            "lock: keep it on screen": false,
                            "seconds of stillness before it comes": 35,
                            "full for this long (s), then a stir = fell asleep → NeverEnding Story": 1,
                            "dream: whole picture misty while idle": 0.86
                        },
                        "folders": {
                            "Smoke": {
                                "controllers": {
                                    "smoke: how much of the glass it covers": 0.91,
                                    "smoke: how far out to the rim": 0.99,
                                    "smoke: turns per minute": 3.01,
                                    "smoke: light inside it": 1.73
                                },
                                "folders": {}
                            },
                            "3D word": {
                                "controllers": {
                                    "3D word: how much darker than the smoke": 0,
                                    "3D word: size (smaller number = bigger)": 2.6,
                                    "3D word: how much the ball bends it": 0.8,
                                    "3D word: depth (0 middle, 1 glass front, more = pops out)": 0.13
                                },
                                "folders": {}
                            }
                        }
                    },
                    "🫖 Idle habits (left alone, each scene does a small thing now and then)": {
                        "controllers": {
                            "on": true,
                            "every (s) — from": 10,
                            "every (s) — to": 15,
                            "only after the globe is left alone for (s)": 3,
                            "how big (1 = as designed)": 1,
                            "lighthouse: the keeper walks past the lamp": true,
                            "igloo: someone moves past the lamp inside": true,
                            "music box: the dancer shifts her pose": true,
                            "crooked clock: the tower creaks and rocks back": true,
                            "model house: a curtain twitches in a window": true,
                            "plasma: a filament reaches out on its own": true
                        },
                        "folders": {}
                    },
                    "🎥 Each film its own camera": {
                        "controllers": {
                            "on": true,
                            "how much, all of it (×)": 1,
                            "eases in / out over (s)": 1.5,
                            "Nightmare: the world tilted (rad)": 0.04,
                            "Wonka, NeverEnding: floating drift (rad)": 0.006,
                            "Polar: push in toward the train (0.12 = 12%)": 0.03,
                            "Polar: …over (s)": 10,
                            "Oz: looking up at the city (rad)": 0.014,
                            "Oz: crane shot, starts this much lower and closer": 0.004,
                            "Oz: …rises to its view over (s)": 2.5,
                            "Méliès: still frame, edges closing in like an iris": 0.71
                        },
                        "folders": {}
                    },
                    "Lens breathing (the picture grows a little as the focus racks)": {
                        "controllers": {
                            "on": true,
                            "at the most (0.035 = 3.5%)": 0.018
                        },
                        "folders": {}
                    },
                    "Startle (the scene inside jumps when the globe is set down hard)": {
                        "controllers": {
                            "on": true,
                            "how high": 0.035,
                            "how quick": 15,
                            "how soon it settles": 0.32
                        },
                        "folders": {}
                    },
                    "Near misses (almost right: the world shows it noticed)": {
                        "controllers": {
                            "…from this speed (mph)": 60,
                            "on": true,
                            "Polar knocks short: the ground trembles (× the landing shake)": 0.5,
                            "one knock short: the train whistle far off (volume)": 0.3,
                            "Oz spin let go short: a gust of the tornado outside": 0.8,
                            "…dies away over (s)": 2.2,
                            "…and whirls the snow inside the globe (×)": 0.6,
                            "Wonka chimes: each right note lit and kept lit (how bright)": 1.2,
                            "scratching the glass: a hairline crack at this share of the way": 0.5,
                            "…and another at": 0.75,
                            "…its little tink (volume)": 0.15,
                            "88: spun close, sparks crackle over the glass (how much)": 1,
                            "window shaken not quite enough: the picture jolts (×)": 0.6,
                            "…and the dark frame almost tips (degrees)": 1.2
                        },
                        "folders": {}
                    },
                    "Méliès shot as old film (frames a second, flicker)": {
                        "controllers": {
                            "frames a second (0 = smooth)": 16,
                            "the projector's light flickers": 0.18
                        },
                        "folders": {}
                    },
                    "Cuts on the beat (scene changes land on the music)": {
                        "controllers": {
                            "on": true,
                            "waits at most (s)": 0.3
                        },
                        "folders": {}
                    },
                    "🎀 Ribbons with the globe's moves (spin, lift, shake)": {
                        "controllers": {
                            "on": true,
                            "colour": "#c7c7c7",
                            "how bright (all)": 1,
                            "thickness (px)": 3.1,
                            "glow": 0.99,
                            "turns over along its length (a band)": 0.6,
                            "trails behind the globe by (s)": 0.22,
                            "grows in over (s)": 0.2,
                            "dies away over (s)": 0.5,
                            "spin: shows from (turns/s)": 0.25,
                            "spin: full at (turns/s)": 1.2,
                            "spin: ring size (× the base)": 1.3,
                            "spin: the base's middle (below the glass, × its radius)": 1.08,
                            "spin: the base's half-width (× the glass)": 0.82,
                            "spin: length (of a turn)": 0.75,
                            "lift: shows from (up speed)": 0.15,
                            "lift: full at (up speed)": 1.2,
                            "lift: turns round the glass on the way up": 1.6,
                            "lift: a wave takes (s) from the base to off the top": 1.25,
                            "lift: a new wave every (s) while it rises": 0.9,
                            "lift: ribbons in a wave": 3,
                            "lift: thickness (× the thickness)": 1.7,
                            "shake: shows from (speed)": 1.05,
                            "shake: full at (speed)": 2.2,
                            "shake: length (of a turn)": 0.6,
                            "round the glass at (× the glass)": 1.1,
                            "set down: rings across the floor": true,
                            "set down: from how hard (0 … 1)": 0.12,
                            "set down: how far they spread (× the base)": 2.2,
                            "set down: they last (s)": 1.1,
                            "set down: rings": 2,
                            "knocks: rings snap out round the glass": true,
                            "knocks: they last (s)": 0.35,
                            "knocks: how far out (× the glass)": 0.05,
                            "knocks: how much they ring": 0.035,
                            "scene change: bands wrap the globe": false,
                            "scene change: bands": 4,
                            "scene change: how much each leans": 0.68,
                            "taken hold of: rings close in round the glass": true,
                            "taken hold of: they start at (× the glass)": 1.26,
                            "taken hold of: they take (s)": 0.7,
                            "taken hold of: rings": 2,
                            "ornament pulled: a ribbon winds up its thread": true,
                            "ornament pulled: climbing speed": 1.1,
                            "ornament pulled: how wide round the thread (px)": 7,
                            "ornament pulled: coils on the way up": 9,
                            "let go: it falls back and rings (s)": 0.6,
                            "spin faster: most rings stacked": 5,
                            "spin faster: all rings at (turns/s)": 1.6,
                            "spin faster: gap between rings (× the glass)": 0.16
                        },
                        "folders": {
                            "Opacity of each": {
                                "controllers": {
                                    "spin: round the base": 0.51,
                                    "lift: up the glass": 0.52,
                                    "shake: round the glass": 0.48,
                                    "set down: rings on the floor": 0.18,
                                    "knocks: rings round the glass": 0.2,
                                    "scene change: bands wrapping the globe": 0.29,
                                    "taken hold of: rings closing in": 0.17,
                                    "ornament pulled / let go": 0.6
                                },
                                "folders": {}
                            }
                        }
                    }
                }
            },
            "🗼 Lighthouse": {
                "controllers": {
                    "Size": 1.45,
                    "A shake this hard lights it": 0.35,
                    "Stays lit after the last shake (s)": 25,
                    "Beam: turns a second": 0.22,
                    "Beam: reach": 1.15,
                    "Beam: spread (rad)": 0.16,
                    "Beam: width where it leaves the lamp": 0.015,
                    "Beam: brightness": 1.6,
                    "Beam with the pirates: longer by (×)": 3.1,
                    "Beam with the pirates: brighter by (×)": 1.95,
                    "Sea: swell at rest": 0.012,
                    "Waves: how hard they crash": 1,
                    "Waves: spray": 1,
                    "Pirates (beam + moon): backdrop darkens by": 0.7,
                    "Pirates: ship size": 1.05,
                    "Pirates: ship sails in (speed)": 0.18,
                    "Pirates: ship rocks": 0.08,
                    "Pirates: shanty volume": 1,
                    "Pirates: Santa speaks after (s)": 1.5,
                    "Pirates: camera rises and falls": 0.05,
                    "Pirates: camera rolls (rad)": 0.035,
                    "Pirates: backdrop sways the other way (× the camera)": 0.35,
                    "Pirates: seasick — the picture drifts out of focus now and then": 0.45,
                    "Pirates: swell speed": 1
                },
                "folders": {
                    "Pirates: rain": {
                        "controllers": {
                            "RAIN: how much (outside and on the lens)": 2,
                            "rain outside: on (0 … 1)": 1,
                            "rain outside: snow turns to rain over (s)": 0.8,
                            "rain on the lens: fills with drops over (s)": 12,
                            "rain outside: how much": 1,
                            "rain outside: falls faster by (× snow)": 16.9,
                            "rain outside: how much the wind slants it": 0.77,
                            "rain outside: streak length": 4.3,
                            "rain outside: streak thickness": 0.115,
                            "rain outside: brightness": 1.17,
                            "rain on the lens: on (0 … 1)": 0.71,
                            "lens: how much water (all drops)": 2,
                            "lens: drop size": 0.91,
                            "lens: how fast drops come and go": 0.04,
                            "lens: how much a drop bends the picture": 0.27,
                            "glass mist: how misted": 0.23,
                            "glass mist: blur": 1.35,
                            "glass mist: darkens": 0.5,
                            "glass mist: pale haze": 0.61
                        },
                        "folders": {}
                    },
                    "Pirates: rain rippling on the table": {
                        "controllers": {
                            "on": true,
                            "drops a second (at full rain)": 135,
                            "how wide a ring spreads": 0.22,
                            "each lasts (s)": 0.75,
                            "brightness": 0.54,
                            "land this close toward us": 2.5,
                            "…and this far behind the globe": 3,
                            "…and this far to each side": 1.4
                        },
                        "folders": {}
                    },
                    "Pirates: the balls on the floor float (E34)": {
                        "controllers": {
                            "how far they settle in (× their size)": 0.45,
                            "smaller ones deeper by": 0.8,
                            "bobbing up and down (× their size)": 0.16,
                            "bobbing: speed (slow swell)": 1.1,
                            "rocking on the swell (radians)": 0.22,
                            "drifting to and fro (× their size)": 0.25,
                            "a ring spreads from each every (s)": 1.6
                        },
                        "folders": {}
                    }
                }
            },
            "🕰 Clock tower": {
                "controllers": {
                    "Colour: stone": "#a3a3a3",
                    "Colour: snow on the ledges": "#040401",
                    "Colour: brick": "#8a8a8a",
                    "Colour: dark trim": "#636363",
                    "Colour: lamppost": "#616194",
                    "Faces shaded (0 flat … 1 strong)": 1,
                    "race to 88: dragging the base counts (× the wheel)": 3,
                    "Clock stopped at: hour": 10,
                    "Clock stopped at: minute": 4,
                    "Town hall size": 1.3,
                    "Snow on the roofs": 0.61,
                    "Cable sags": 0.11,
                    "lamppost: height (the wire clears the hall; too low and the post steps forward)": 0.75,
                    "Fire trails: angle across the square (°)": 7,
                    "Trees round the square": 0,
                    "Spun: the hall follows at most (°)": 8,
                    "Spun: how much it follows": 0.06,
                    "Spun: how quickly it eases": 4
                },
                "folders": {}
            },
            "⚡ 88 (speed readout)": {
                "controllers": {
                    "Readout: per turn a second": 140,
                    "mph readout: shows only from (mph)": 25,
                    "Readout: climbs (lower = slower)": 0.3,
                    "Readout: size": 0.31,
                    "Readout: brightness": 2.9,
                    "Readout: up / down (− is up)": -0.55,
                    "Readout: left / right": 0,
                    "Secret: the number (the most it reads)": 88,
                    "Secret: held on it for (s)": 1,
                    "Jump: electricity before the flash (s)": 1.4,
                    "Jump: flash held white (s)": 0.08,
                    "Jump: flash fades over (s)": 0.9,
                    "Jump: Santa speaks after the flash (s)": 0.6,
                    "Fire: flames, how tall": 0.24,
                    "Fire: flames, how wide": 0.062,
                    "Fire: smoke, how much": 1,
                    "Fire: embers, how many": 1,
                    "Fire: burns at full for (s)": 2.5,
                    "Electricity: arcs at once": 6,
                    "Electricity: stands off the glass": 0.05,
                    "Electricity: core thickness": 0.006,
                    "Electricity: glow round it (× core)": 6,
                    "Electricity: forks off each arc": 2,
                    "Electricity: blinks out (how often)": 0.3,
                    "Electricity: re-strikes a second": 16,
                    "Electricity: brightness": 2.6
                },
                "folders": {}
            },
            "🎃 Nightmare Before Christmas": {
                "controllers": {
                    "Spider on the ornament: from (share across, next visit)": 0.15,
                    "Spider on the ornament: to (share across, next visit)": 0.35,
                    "Spider on the ornament: down from the top (next visit)": 0.2,
                    "Santa's line: after the scene appears (s)": 1,
                    "Candle: brightness": 0.85,
                    "Candle: flicker": 0.24,
                    "Candle: glows through the skin": 0,
                    "Candle: gutters (times a minute)": 3,
                    "Candle: leaps when shaken": 1.75,
                    "Pumpkin: colour": "#090401",
                    "Pumpkin: colour on the lobes": "#ca8c49",
                    "Pumpkin: waxy shine": 0.33,
                    "Pumpkin: wall thickness": 0.15,
                    "Stop-motion: frames a second (0 = smooth)": 12,
                    "Stop-motion: whole scene smooth while the spider swarm runs": false,
                    "Pumpkin: breathes in and out": 0.024,
                    "The room around it: sinks into the dark": 0.36,
                    "Railings: behind the globe (× its radius)": 1.67,
                    "Railings: reach out each side (× its radius)": 4.25,
                    "Railings: height (×)": 2.07,
                    "Railings: sunk into the floor (× the radius)": 0.035,
                    "Crosses: colour": "#121212",
                    "Crosses: size": 1.85,
                    "Crosses: sunk into the floor (× their size)": 0.085,
                    "Crosses: left / right (× the radius)": -1.91,
                    "Crosses: back / front (× the radius)": 0.92,
                    "Edge light: from (°, 0 = behind, 90 = right)": 62,
                    "Edge light: up (°)": 38,
                    "Edge light: brightness": 1.04,
                    "Spider on the ornament: size (× the ball)": 0.35,
                    "Spider: pull its thread this far for the swarm (of the full stretch)": 0.5,
                    "Swarm: how many spiders": 100,
                    "Swarm: falls over (s)": 2.5,
                    "Swarm: spider size": 1,
                    "Swarm: how fast they run off": 1.1,
                    "Spiders: leg frames a second (they move every frame)": 12
                },
                "folders": {
                    "Pumpkin (outside, by the dead tree)": {
                        "controllers": {
                            "left / right (× radius)": 1.06,
                            "back / front (× radius)": 0.55,
                            "turned (°)": -24,
                            "size (× radius)": 0.32,
                            "lifted (+) / sunk (−) (× radius)": -0.085,
                            "sits crooked (°)": 11.5
                        },
                        "folders": {}
                    },
                    "Coffin present (in the globe)": {
                        "controllers": {
                            "height (× radius)": 1.05,
                            "leans (°)": -5.5,
                            "turned (°)": 17,
                            "sunk into the snow (× radius)": 0.02,
                            "peeks every (s) — from": 3,
                            "peeks every (s) — to": 7,
                            "lid opens (rad)": 1.25,
                            "eyes look about for (s)": 2.8,
                            "eyes brightness": 3.45,
                            "ribbon paleness": 0.4,
                            "backlight on the lacquer edges": 0.96
                        },
                        "folders": {}
                    },
                    "Lamplighter (walks past behind the railings)": {
                        "controllers": {
                            "comes every (s) — from": 3,
                            "comes every (s) — to": 6,
                            "walking speed (his heights a second)": 0.55,
                            "size (his height, × globe radius)": 2.47,
                            "behind the railings by (× radius)": 0.55,
                            "starts / ends this far out (× radius)": 5.5,
                            "chance he stops to raise his lantern": 0.5,
                            "lantern window brightness": 1.35,
                            "lantern click: how near counts (× his height)": 0.12,
                            "lantern out: how long he jumps (s)": 0.35,
                            "lantern out: how fast he runs off (× walking)": 3.2,
                            "after: holds the lantern up out of sight for (s)": 4,
                            "after: runs the pole out (× its length)": 8,
                            "after: how fast it goes up": 2.2
                        },
                        "folders": {}
                    },
                    "Dead tree": {
                        "controllers": {
                            "left / right (× radius)": 2.73,
                            "back / front (× radius)": -0.28,
                            "height (× radius)": 2.88,
                            "bark: brightness": 0.07,
                            "ornaments: size": 1.35,
                            "ornaments: rattle when shaken": 2.1,
                            "ornaments: settle speed": 3.25,
                            "spider web: thread thickness": 0.0011,
                            "spider web: colour": "#b8b8b8",
                            "spider web: how far its middle pulls out (× tree height)": 0.1,
                            "spider web: snaps after at least this many pulls": 7,
                            "spider web: … and at most this many": 10,
                            "spider web: how hard the pieces fly at you": 1,
                            "ornaments: swayed by the wind outside (more in a blizzard)": 1,
                            "ornaments: thrown about when the window is shaken": 1
                        },
                        "folders": {}
                    },
                    "Wind-up bats": {
                        "controllers": {
                            "how many": 3,
                            "how far out (glass radii)": 1.8,
                            "down from the top of the globe": 0.23,
                            "turns a second": 0.17,
                            "size": 2.6,
                            "wing poses a second": 6,
                            "bats: brightness": 0.04
                        },
                        "folders": {}
                    }
                }
            },
            "🧊 Igloo": {
                "controllers": {
                    "Igloo: size": 1.51,
                    "Glow behind the igloo": 0.1,
                    "Eyes: door faces the camera within (±°)": 10,
                    "Eyes: after facing it for (s)": 3,
                    "Eyes: each pair after the last (s)": 0.8,
                    "Eyes: size": 1,
                    "Eyes: brightness": 1.8,
                    "Eyes: lamp inside dims by": 0.85,
                    "Trees round it": 0,
                    "Night sky behind the lights: how dark": 1,
                    "Northern lights: a shake this hard stirs them": 0.32,
                    "Northern lights: how strongly a shake ripples them": 1.6,
                    "Northern lights: fade back over (s)": 8.1,
                    "Northern lights: ripple speed": 2.05,
                    "Northern lights: speed-up on any shake": 10,
                    "Northern lights: fastest they ever run": 2.5,
                    "Stars": 2,
                    "Lamp inside: glow": 2,
                    "Northern lights: shake ripple height": 0.06
                },
                "folders": {}
            },
            "🩰 Music box": {
                "controllers": {
                    "Trees round the stage": 6,
                    "Dancer: size": 1.35,
                    "Tune: a beat every … degrees of turning": 8,
                    "Santa pleased: at least … beats a second": 1.5,
                    "Santa pleased: at most … beats a second": 4,
                    "Santa pleased: played well for (s)": 5,
                    "Ribbon: times round": 3.2,
                    "Ribbon: width (the big one)": 0.1,
                    "Ribbon: diagonal stripes along it (0 = plain)": 90,
                    "Ribbon: stripes dark (0 black … 1 none)": 1,
                    "Ribbon: stripes lean (1 ≈ 45°, 0 straight across)": 0,
                    "Ribbon: second one — width (× the big one, 0 = none)": 0.45,
                    "Ribbon: second one — further out from the glass": 0.05,
                    "Ribbon: second one — set round from the big one (of a turn)": 0.5,
                    "Ribbon: out from the glass": 0.06,
                    "Ribbon: winds on over (s)": 2.6,
                    "Ribbon: stays (s)": 6,
                    "Ribbon: unwinds over (s)": 2,
                    "Ribbon: turns a second": 0.06
                },
                "folders": {}
            },
            "🔦 Light on the globe": {
                "controllers": {
                    "pool: brighter at the globe": 0.22,
                    "pool: reaches (× globe radius)": 2.6,
                    "edges: darker by": 0.55
                },
                "folders": {}
            },
            "🎬 Cinema": {
                "controllers": {
                    "opening shot: starts this close (×)": 0.92,
                    "opening shot: pull back over (s)": 5,
                    "opening shot: out of focus at first": 0.53,
                    "film light cue: lasts (s)": 4,
                    "shake out of a film: wait for the beat up to (s)": 0.8,
                    "evening: light dims and wanders over time": true,
                    "evening: over (minutes)": 8,
                    "evening: dims by": 0.35,
                    "evening: pool wanders (× radius)": 0.35
                },
                "folders": {}
            },
            "👁 Films: readability": {
                "controllers": {
                    "Oz: calm light behind the Tin Man": 0.45,
                    "Oz: its size": 0.44,
                    "Oz: its brightness": 0.68,
                    "Polar: ticket width (next visit)": 1.5,
                    "Polar: ticket turns to and fro (rad)": 0.32,
                    "Polar: ticket brightness": 1.4,
                    "Polar: BELIEVE on the ticket, down from the middle (next visit)": 0,
                    "Polar: BELIEVE size (next visit)": 1.3,
                    "Polar: BELIEVE turned (°, next visit)": -7,
                    "Polar: BELIEVE punched-hole size (next visit)": 1,
                    "Polar: BELIEVE punched in over (s)": 2.4,
                    "idle smoke may come over a film": false,
                    "Polar: ticket lags in the glycerine (s, 0 = none)": 0.6,
                    "Polar: BELIEVE hole rims (0 = black, 1 = white)": 0,
                    "Polar: how far the shaken ticket may reach (1 = the glass)": 0.9,
                    "Polar: ticket bends as the globe is spun (0 = flat)": 0.5
                },
                "folders": {}
            },
            "💬 Captions (hints and lines)": {
                "controllers": {
                    "position: up from the bottom (% of height)": 6.5,
                    "position: left / right (% of width)": 0,
                    "text: hidden rope pulled": "Some things only fall when the whole world trembles…",
                    "text: globe knocked on the floor": "Three rings of a bell, they say, and the night train comes…",
                    "text: light cord not pulled far enough": "Not every star falls for a gentle hand…",
                    "text: first chime rung": "Low, then higher, then higher still… somewhere a world of “pure imagination” is listening.",
                    "…only if no other note is rung within (s)": 2,
                    "text: globe spun, but not long enough": "The yellow brick road begins where the storm ends…",
                    "…after spinning fast for (s)": 0.8,
                    "spinning: wind builds toward the tornado after (s)": 0,
                    "spinning: wind from the speed of the turn": 0.7,
                    "text: in the House (Home Alone)": "Some houses only come alive when nobody is looking…",
                    "…after this long in the House (s)": 5,
                    "Santa sees the owl: after it has been there (s)": 2,
                    "text: owl clicked (Santa, as it flies off; empty = none)": "Hoo-hoo… off you go, old watcher. Somebody has to keep an eye on the night.",
                    "…after the click (s)": 0.6,
                    "Santa sees the moon: after the pull (s)": 0.8,
                    "Santa on the Oompa-Loompas: after the reveal (s)": 1,
                    "Santa on Home Alone: after the reveal (s)": 1,
                    "Santa on the Tin Man (Oz): after the reveal (s)": 2,
                    "text: Wonka line, round 1": "Hurry, Violet!",
                    "text: Wonka line, round 2": "This way, Grandpa!",
                    "hint: stays (s)": 3.2,
                    "hint: not again for (s)": 25,
                    "hint: dust": 190,
                    "hint: size": 0.9,
                    "hint: writes in faster ×": 2.15,
                    "hint: line waves (0 = no line)": 0.8,
                    "hint: line sweeps across in (s)": 1.4,
                    "hint: letters follow the line after (s)": 0.35,
                    "hint: line thickness (px, tapered)": 9.8,
                    "hint: line ripple speed": 10.1,
                    "hint: line ripple size": 0.58,
                    "recorded hint voices: volume": 1,
                    "about sign: line 1": "Snowreel",
                    "about sign: line 2": "A snow globe that dreams in films.",
                    "about sign: line 3": "Shake it. Spin it. Hold it still.",
                    "about sign: line 4": "Seven films, thirty-five secrets.",
                    "about sign: line 5": "Pull, knock, play — shake the world.",
                    "about sign: line 6": "An Unknown Christmas Experiment",
                    "about sign: text size": 1,
                    "about sign: room round the globe goes dark": 1
                },
                "folders": {}
            },
            "💥 Broken glass (scratch it enough)": {
                "controllers": {
                    "Santa speaks after (s) — hints/glass-careful, glass-oz, glass-lights-off": 0.8,
                    "on": true,
                    "breaks after this many scratches": 392,
                    "cracks spread for (s)": 0.7,
                    "water level drops at the burst (of the globe's height)": 0.15,
                    "water running out of the cracks (amount)": 0.5,
                    "drop size (× radius)": 0.05,
                    "then a breath before it bursts (s)": 0.25,
                    "breaks at this height (× radius, 0 = the middle)": 0.8,
                    "how jagged the broken rim (× radius)": 0.14,
                    "glass thickness (× radius)": 0.029,
                    "shards (about 2× this)": 10,
                    "burst force": 2.95,
                    "shards tumble": 10,
                    "slow motion at the burst (× speed)": 0.69,
                    "slow motion lasts (s)": 0.55,
                    "gravity": 9.9,
                    "bounce off the floor": 0.3,
                    "broken glass brightness": 1.31,
                    "picture jolts at the burst (px)": 7,
                    "sound: cracks and shatter (volume)": 0.8
                },
                "folders": {
                    "Oz: the witch's hat melts": {
                        "controllers": {
                            "on": true,
                            "thrown up this high": 1,
                            "lands: left / right (× radius)": -0.95,
                            "lands: back / front (× radius)": 1.05,
                            "starts melting after landing (s)": 0.5,
                            "melts over (s)": 4.5,
                            "slumps this far (0 … 1)": 0.88,
                            "spreads as it slumps": 0.4,
                            "water on the floor (× radius)": 0.75,
                            "dark melted pool (× radius)": 0.45,
                            "landing: squash on impact": 1,
                            "landing: slides on": 1,
                            "landing: rocks as it rights itself": 1,
                            "melt: ragged line and drips down the sides": 1,
                            "melt: the tip droops and buckles over": 1,
                            "melt: wobble": 1,
                            "pool darkness": 0.04,
                            "steam": 1.8
                        },
                        "folders": {}
                    },
                    "Water running down the glass (beads on the lens)": {
                        "controllers": {
                            "on": true,
                            "how many at the break": 0.75,
                            "size (× a bead)": 0.6,
                            "grip: how heavy a bead must be to slide": 0.9,
                            "slide speed": 0.5,
                            "wanders left and right": 0,
                            "specks hold it (stop-start)": 0.6,
                            "leaves tiny beads behind": 0.5,
                            "how much each bends the picture": 0.52,
                            "water keeps seeping for (s)": 4.5,
                            "then dries over (s)": 10
                        },
                        "folders": {}
                    }
                }
            },
            "🔮 Plasma Globe": {
                "controllers": {
                    "filaments: how many": 32,
                    "filaments: thickness": 0.0095,
                    "filaments: how fast they sweep round the glass": 12.25,
                    "filaments: how often they change direction": 0.85,
                    "filaments: how fast they writhe": 10,
                    "filaments: how kinked": 1,
                    "filaments: fine crackle": 1,
                    "filaments: flicker and shiver": 0.55,
                    "pointer: how strongly it draws them": 40,
                    "pointer: from how far round (rad)": 1.1,
                    "pointer: the one that reaches it, thicker by": 2.4,
                    "pointer: the one that reaches it, brighter by": 2,
                    "brightness": 1.6,
                    "glass broken, lamp out: the room goes dark by": 0.85,
                    "sound: hum": 0.12,
                    "sound: sizzle": 0.05,
                    "sound: crackles": 0.35,
                    "sound: how much louder when touched": 1,
                    "glow round the electrode": 0.91,
                    "colour: light": "#d9b8ff",
                    "colour: core of the filaments": "#ffffff"
                },
                "folders": {}
            },
            "🏚 Crooked clock tower (home scene)": {
                "controllers": {
                    "size (next build)": 1,
                    "leans (next build)": 1,
                    "twists (next build)": 1,
                    "degrees of spin per step of a hand": 22,
                    "hands: most steps a second": 3,
                    "midnight: how hard the bats burst out": 1,
                    "midnight: goes dark over (s)": 1.85,
                    "midnight: how dark the room goes (over 1: toward black)": 1.5,
                    "midnight: dark held before the flash (s)": 0.6,
                    "midnight: bats bursting out of the clock": 120,
                    "bats circling the spire (rebuilds the scene)": 5,
                    "wood brightness": 0.62,
                    "stone brightness": 0.55,
                    "lantern brightness": 1.6,
                    "sound: ticks and the bell (volume)": 0.9,
                    "midnight bell: louder by (×)": 1.6,
                    "midnight bell: the deep shudder under it": 1,
                    "midnight bell: camera knocked over by (rad)": 0.07,
                    "midnight bell: how fast it swings back": 3.2,
                    "midnight bell: how soon it settles": 1.1
                },
                "folders": {
                    "Midnight: bats loose in the room": {
                        "controllers": {
                            "on": true,
                            "how many": 41,
                            "size (× the globe)": 0.42,
                            "speed": 1.4,
                            "they come out over (s)": 1.45,
                            "wing poses a second": 11
                        },
                        "folders": {}
                    }
                }
            },
            "📮 Share card": {
                "controllers": {
                    "shutter flash: how bright": 0.55,
                    "the frame flies into the card over (s)": 1.25,
                    "the print develops over (s)": 1.8,
                    "picture: room round the globe (× its width)": 1.3,
                    "picture: globe sits higher (room for the words below)": 0.5,
                    "card: width (px — kept inside the window)": 440,
                    "card: striped edge (px)": 12,
                    "Santa Claus rank: edge stripe 1 (red)": "#b3121b",
                    "Santa Claus rank: edge stripe 2 (dark green)": "#163d24",
                    "Santa Claus rank: counter gold (bottom left)": "#e2b75a",
                    "card: space under the scores (px)": 34,
                    "card: space between the title and the scores (px)": 26,
                    "card tilts with the mouse (°)": 6,
                    "snow falling in the picture": 18,
                    "closing: fades out over (s)": 0.3,
                    "the room behind: how dark": 0.97,
                    "the room behind: blur (px)": 6
                },
                "folders": {
                    "Ranks (by points)": {
                        "controllers": {
                            "1: name": "Snowflake",
                            "1: from points": 0,
                            "1: Santa's line": "Every storm begins with one.",
                            "2: name": "Stocking Stuffer",
                            "2: from points": 10,
                            "2: Santa's line": "Small, but you found your way in.",
                            "3: name": "Elf",
                            "3: from points": 30,
                            "3: Santa's line": "Quick hands. The workshop noticed.",
                            "4: name": "Toymaker",
                            "4: from points": 55,
                            "4: Santa's line": "Now you make the wonders.",
                            "5: name": "Reindeer Keeper",
                            "5: from points": 85,
                            "5: Santa's line": "They only follow those who listen.",
                            "6: name": "Sleigh Pilot",
                            "6: from points": 115,
                            "6: Santa's line": "Steady hands. The night is yours.",
                            "7: name": "Santa Claus",
                            "7: from points": 150,
                            "7: Santa's line": "Ho. You have seen it all."
                        },
                        "folders": {}
                    }
                }
            },
            "🔎 Bottom icons and found counter": {
                "controllers": {
                    "shown": true,
                    "score so far (not shown yet)": 0,
                    "score: points a film": 10,
                    "score: Méliès film, extra points": 5,
                    "score: NeverEnding film, extra points": 5,
                    "found: sparks in the burst": 22,
                    "found: a ribbon of light round the corner": true,
                    "found: how far the burst flies": 1.3,
                    "all bottom icons: height (px)": 16,
                    "wide icons drawn shorter, to look even (0 = same height)": 1,
                    "all bottom icons: gap between (px)": 24,
                    "all bottom icons: distance from the sides (px)": 32,
                    "all bottom icons: distance from the bottom (px)": 22,
                    "top-left line: colour": "#b5b5b5",
                    "top-left line: opacity": 0.75,
                    "secrets: out of": 35,
                    "hint button (bottom middle): size (× the other icons)": 2,
                    "hint button: room above it for the gold words (px)": 10
                },
                "folders": {
                    "Secrets: points": {
                        "controllers": {
                            "E01 · Preloader shake: points": 1,
                            "E02 · Window shake: points": 2,
                            "E03 · Pulling the moon: points": 3,
                            "E04 · Pulling the baubles: points": 2,
                            "E05 · Breaking the glass: points": 5,
                            "E06 · Oz witch dissolve: points": 4,
                            "E07 · The frog goes to Oz: points": 6,
                            "E08 · Lighthouse pirates: points": 4,
                            "E09 · Owl: points": 2,
                            "E10 · Ballerina: points": 3,
                            "E11 · Back to the future: points": 5,
                            "E12 · Snowman magic: points": 2,
                            "E13 · Snowman sleep: points": 2,
                            "E14 · Where is Ms Claus: points": 4,
                            "E15 · Polar Express: believe: points": 2,
                            "E16 · Polar Express: walnut: points": 5,
                            "E17 · Polar Express: conductor whistle: points": 1,
                            "E18 · Home Alone: paint: points": 2,
                            "E19 · Willy Wonka tornado: points": 3,
                            "E20 · Willy Wonka lock combination: points": 6,
                            "E21 · NeverEnding: books fall: points": 3,
                            "E22 · NeverEnding: the hourglass ends: points": 3,
                            "E23 · Nightmare: the web breaks: points": 3,
                            "E24 · Nightmare: the spiders: points": 2,
                            "E25 · Nightmare: the man flies away: points": 3,
                            "E26 · Nightmare: the lantern goes out: points": 5,
                            "E27 · Text by keyboard: points": 5,
                            "E28 · 3D: points": 3,
                            "E29 · Home Alone: Santa sneezes: points": 4,
                            "E30 · Electrical blackout: points": 4,
                            "E31 · I wanna be rich: points": 4,
                            "E32 · Beetlejuice: three knocks: points": 5,
                            "E33 · The paper frog croaks: points": 2,
                            "E34 · Lighthouse: the baubles float: points": 5,
                            "E35 · Méliès: the print coloured by hand: points": 5
                        },
                        "folders": {}
                    },
                    "Found: the ribbon": {
                        "controllers": {
                            "size": 1.8,
                            "curls round the counter": 1.4,
                            "strands": 2,
                            "delay between strands (s)": 0.1,
                            "runs for (s)": 2.2,
                            "lit at once (of each strand)": 0.81,
                            "thickness (px)": 1.05,
                            "glow behind": 0.7
                        },
                        "folders": {}
                    },
                    "Santa talking: his icon gold, rings behind it": {
                        "controllers": {
                            "on": true,
                            "rings grow to (× the icon)": 2.8,
                            "a ring every (s)": 2.2,
                            "rings: how bright": 0.6,
                            "hat wobbles while he talks (degrees)": 7
                        },
                        "folders": {}
                    }
                }
            },
            "🚪 Inside a film: how to leave (foot of the picture)": {
                "controllers": {
                    "on": true,
                    "text": "Shake the globe to leave the film",
                    "comes in after the title has gone (s)": 0.8,
                    "stays (s)": 3.5,
                    "fades in / out over (s)": 0.8,
                    "opacity": 0.6,
                    "colour": "#ececec",
                    "not shown again once a film has been shaken out of this many times": 2
                },
                "folders": {}
            },
            "⏳ Preloader: lines under the globe (next load)": {
                "controllers": {
                    "on": true,
                    "first line after the globe is drawn (s)": 0.8,
                    "each line is up for (s)": 1.8,
                    "fades in / out over (s)": 0.35,
                    "under the globe (× its radius)": 1.8,
                    "how bright": 0.55,
                    "line 1": "Shake the globe to change the scene.",
                    "line 2": "Spin it, and see what happens.",
                    "line 3": "Hold it still: the clock tells its secrets.",
                    "line 4": "Lift it, and drop it three times in a row.",
                    "line 5": "Drag sideways to turn the world round.",
                    "line 6": "Pull the ornaments. Some give more than others.",
                    "line 7": "Every film hides a secret or two.",
                    "line 8": "Seven films. Thirty-five secrets.",
                    "line 9": "Scratch the glass… gently.",
                    "line 10": "Click what moves. Things answer back.",
                    "line 11": "Shake the window itself, too.",
                    "line 12": "Be still long enough, and it dreams.",
                    "line 13": "Look into the trees. Someone looks back.",
                    "line 14": "Pull the moon down by its cord.",
                    "line 15": "Sound on: Santa has things to say.",
                    "line 16": "Wrong world? Shake again."
                },
                "folders": {}
            },
            "🎬 Title card and lesson": {
                "controllers": {
                    "on (after the preloader)": true,
                    "lesson only the first visit": false,
                    "room dark behind the lesson": 0.89,
                    "after: the room's light comes back over (s)": 3,
                    "base dragged sideways: how far it turns (× scroll)": 3.4,
                    "wheel / sideways scroll: turns the other way": true,
                    "music during it (× its level)": 0.1,
                    "title alone on black, then the ink opens the scene (s)": 3,
                    "lesson comes in once the ink has opened (0 … 1)": 0,
                    "fades (s)": 0.4,
                    "lesson starts after the title (s)": 0.5,
                    "each step shown at least (s)": 1.5,
                    "step II: how fast a spin counts (turns/s)": 0.55,
                    "step II done: swirl and bells, louder by (× the scene-change sound; 0 = none)": 2.5,
                    "tick held before the next step (s)": 0.2,
                    "lesson card: in the globe, its lower part (off: at the foot)": true,
                    "lesson card: below the glass middle (× its radius)": 0.38,
                    "lesson card: up by (px)": 15,
                    "lesson over: its smoke thins away in (s)": 2.2,
                    "lesson: black smoke in the glass behind it (0 none … 1 full)": 0.8,
                    "gold ribbon at steps II (round a secret), III (round the base), V (round the hint button) and VI (up round the globe)": true,
                    "ribbon: first after the step comes (s)": 0,
                    "ribbon: then again every (s), until done": 5,
                    "step II (the gold ribbon): shown for (s), then on": 4.5,
                    "step II: one ribbon to each ornament, each this much after the last (s)": 0.18,
                    "step V: after the press, the riddle read for (s) before step VI": 4
                },
                "folders": {
                    "Title": {
                        "controllers": {
                            "title fades in, middle to ends (s)": 3,
                            "subtitle starts after (s)": 1.1,
                            "subtitle letters come over (s)": 1.2,
                            "subtitle lighter (px off each stroke)": 0.5,
                            "height (× screen)": 0.2,
                            "creeps toward us (a second)": 0.054,
                            "brightness": 0.48
                        },
                        "folders": {}
                    },
                    "Step words (| breaks the line)": {
                        "controllers": {
                            "step I: shake": "Take hold of the globe,|and shake it",
                            "step II: the gold ribbon": "Where a gold ribbon curls,|something is hidden",
                            "step III: turn": "Drag or scroll sideways|to turn it round",
                            "step IV: hold": "Hold it still, and the clock|tells its secrets",
                            "step V: the hint button": "Lost? The glass below|whispers a hint for this scene",
                            "step VI: drop it three times": "Lift the globe, and drop it|three times in a row"
                        },
                        "folders": {}
                    }
                }
            },
            "🕰 Menu (hold the globe still: hour markers)": {
                "controllers": {
                    "on: hold the globe to open the menu": true,
                    "hold for (s, the dark gathers meanwhile) ": 0.2,
                    "markers start (× radius from the middle)": 1.04,
                    "big marker length (× radius)": 0.145,
                    "small marker length (× radius)": 0.035,
                    "marker thickness (px)": 1.1,
                    "film icon size": 1.44,
                    "stagger: seconds between markers (average)": 0.015,
                    "each marker: line draws over (s)": 0.3,
                    "each marker: moves into place over (s)": 0.35,
                    "each starts this much further out (0.1 = 10%)": 0.12,
                    "brightness": 1.21,
                    "Colour: big markers (films) and their icons": "#d1d1d1",
                    "Colour: small markers": "#919191",
                    "room goes this dark (1 = as the about sign)": 1.11,
                    "…and inside a film's scene, this dark": 1.65,
                    "secrets found: icon colour": "#ffffff",
                    "secrets found: icon opacity": 1,
                    "smoke in the glass: how much it shows through the dark (×)": 1,
                    "music drops to (× while open)": 0.82,
                    "sound: opening — breath and bell (volume)": 0.7,
                    "tick: big markers (volume, 0 = silent)": 0,
                    "tick: small markers (volume, 0 = silent) ": 0,
                    "lettered in the glass as it opens (| or / = new line)": "The clock knows/more than it shows.",
                    "…and under it, how to go on (| or / = new line; empty = none)": "Click the hands/to know more.",
                    "…after (s)": 0.8,
                    "…this wide (× the glass)": 0.9,
                    "riddle 1 (written in the glass)": "Some houses travel. Spin them fast enough.",
                    "riddle 2 (written in the glass)": "Lift and drop it three times, and the silence starts to hum.",
                    "riddle 3 (written in the glass)": "Leave the cabin alone for a moment. Absence is an invitation.",
                    "riddle 4 (written in the glass)": "A melody is a key. Play the hanging chimes in order, three times over.",
                    "riddle 5 (written in the glass)": "Leave it be until it dreams. Close your eyes before the story does.",
                    "riddle 6 (written in the glass)": "Wind the crooked clock forward to its last hour.",
                    "riddle 7 (written in the glass)": "The night has one eye. Send the rocket into it.",
                    "hints: letter size (all hints and the opening line)": 175,
                    "hints: letter size of the films' riddles": 200,
                    "secrets: show their icons at the small markers (off: ?)": false,
                    "secrets' icons at the small markers: height (px)": 32,
                    "this scene's secrets: gold (marker, icon, riddle)": "#e3b04b",
                    "this scene's secrets: marker and icon paler (the grade deepens their gold)": 0.35,
                    "this scene's secrets: marker longer (×)": 1.6,
                    "this scene's secrets: marker bolder (×)": 2.5,
                    "clock's words: clean letters (0 rusty edge … 1 clean)": 1,
                    "clock's words: brightness (×)": 1.6,
                    "clock's words: edge softness (smooth, not stepped)": 0.16,
                    "clock's words: keep their size (no slow shrink)": true,
                    "words drawn small (low resolution): keep thin strokes": 0.09,
                    "smoke in the glass: held back after it opens (s, the shockwave first)": 0,
                    "smoke in the glass: then fills in over (s)": 1.2
                },
                "folders": {
                    "Secrets found: their picture in the glass": {
                        "controllers": {
                            "on": true,
                            "opacity": 0.15,
                            "swirl (middle turned against the rim)": 0.47,
                            "swings left and right (°)": 3.5,
                            "one swing there and back (s)": 10.7,
                            "blur at the edges": 0.022,
                            "blur starts from (0 middle … 1 rim)": 0.35,
                            "soft round edge": 0.19,
                            "edges darker": 0.37,
                            "breathes closer and back": 0.05,
                            "brightness": 1.1,
                            "contrast": 1.15,
                            "size (× the glass)": 1,
                            "fades in and out (s)": 0.7
                        },
                        "folders": {}
                    },
                    "Secrets: the small markers' riddles (in order round the dial)": {
                        "controllers": {
                            "E01 · Preloader shake (| = new line)": "Even while it loads, the globe wants to be shaken.",
                            "E02 · Window shake (| = new line)": "Even the window around you can tremble.",
                            "E03 · Pulling the moon (| = new line)": "Some lights hang out of sight. Shake your whole window, and the night comes down.",
                            "E04 · Pulling the baubles (| = new line)": "A thread that gives a little… pull it further, and it gives a lot.",
                            "E05 · Breaking the glass (| = new line)": "Scratch long enough, and even glass gives up.",
                            "E06 · Oz witch dissolve (| = new line)": "In the city of green, glass is all that keeps her dry. Break it.",
                            "E07 · The frog goes to Oz (| = new line)": "A paper frog, a story without end… and a wind to Oz.",
                            "E08 · Lighthouse pirates (| = new line)": "At the lighthouse, when the moon and the lamp both shine, the pirates come.",
                            "E09 · Owl (| = new line)": "An owl in the trees has been watching you. Catch it looking.",
                            "E10 · Ballerina (| = new line)": "She dances only when the music keeps its time.",
                            "E11 · Back to the future (| = new line)": "Spin the clock tower at just the right speed, and time forgets the year.",
                            "E12 · Snowman magic (| = new line)": "A hat that falls is never just a hat.",
                            "E13 · Snowman sleep (| = new line)": "Stay still long enough, and someone else will fall asleep.",
                            "E14 · Where is Ms Claus (| = new line)": "Wait at her door. She is never far from it.",
                            "E15 · Polar Express: believe (| = new line)": "Crack the walnuts. The third one sounds different.",
                            "E16 · Polar Express: walnut (| = new line)": "Ten walnuts are not too many for the nutcracker.",
                            "E17 · Polar Express: conductor whistle (| = new line)": "Every journey begins with a hat and a breath.",
                            "E18 · Home Alone: paint (| = new line)": "The empty house keeps a tin of paint. Shake the window to tip it.",
                            "E19 · Willy Wonka tornado (| = new line)": "In the chocolate room, a fast spin makes a wind. Hold on to your little men.",
                            "E20 · Willy Wonka lock combination (| = new line)": "Pure, almost. Then all the way.",
                            "E21 · NeverEnding: books fall (| = new line)": "Drop the globe like a stamping foot, and the stories come falling.",
                            "E22 · NeverEnding: the hourglass ends (| = new line)": "Every dream runs out. Wait for the hourglass's last grain.",
                            "E23 · Nightmare: the web breaks (| = new line)": "What holds, holds only until it doesn't.",
                            "E24 · Nightmare: the spiders (| = new line)": "Tug at the one who spins. She has company.",
                            "E25 · Nightmare: the man flies away (| = new line)": "In the Nightmare, spin up a wind. It takes those it likes best.",
                            "E26 · Nightmare: the lantern goes out (| = new line)": "When the lamplighter stops, put out his light.",
                            "E27 · Text by keyboard (| = new line)": "Some doors open to the right name, typed on your keyboard.",
                            "E28 · 3D (| = new line)": "Shake the window once more, and the world grows a third dimension.",
                            "E29 · Home Alone: Santa sneezes (| = new line)": "Feathers in the air and a fan to stir them: even Santa's nose gives in.",
                            "E30 · Electrical blackout (| = new line)": "Lightning in a jar is only polite while the jar is whole. Break it.",
                            "E31 · I wanna be rich (| = new line)": "Greed is counting to ten in green. Pick up the emeralds.",
                            "E32 · Beetlejuice: three knocks (| = new line)": "Knock three times on the crooked house: lift the globe, and drop it.",
                            "E33 · The paper frog croaks (| = new line)": "Folded paper has a voice too. Give the frog a poke.",
                            "E34 · Lighthouse: the baubles float (| = new line)": "When the sea comes ashore, drop a bauble into it.",
                            "E35 · Méliès: the print coloured by hand (| = new line)": "Once the rocket is in the moon's eye, pull the moon's cord for paint."
                        },
                        "folders": {}
                    },
                    "Shockwave as it opens": {
                        "controllers": {
                            "on": true,
                            "ring shoves the picture (screen heights)": 0.011,
                            "radial blur behind the ring (screen heights)": 0.036,
                            "whole picture blurred toward the globe at first": 0.018,
                            "ring thickness (screen heights)": 0.26,
                            "how far it runs (screen heights)": 0.75,
                            "how long (s)": 2.45
                        },
                        "folders": {}
                    },
                    "Legend at the foot (what gold means)": {
                        "controllers": {
                            "show it": true,
                            "words (| or / = new line)": "Hidden in this scene/Click a gold hand to know more",
                            "comes in after the clock opens (s)": 0.6,
                            "fade (s)": 0.6,
                            "opacity": 0.95,
                            "now and then outside the clock: a riddle of something hidden here": true,
                            "hint button: its riddle stays up for (s)": 4,
                            "hint button: when nothing is left here, it says": "Everything in this scene has been discovered",
                            "reminder: first after a scene comes (s)": 3,
                            "reminder: then every (s)": 5,
                            "reminder: stays up (s)": 3,
                            "reminder: not until this long after the clock closes (s)": 2,
                            "riddle: its soft sparkle sound (0 = none)": 0.05,
                            "gold sparks popping up off the words (0 = none)": 16,
                            "sparks: how high (px)": 46,
                            "sparks: last (s)": 1.3
                        },
                        "folders": {}
                    }
                }
            },
            "⛄ Snowman (rim light, sleep, hat, rabbit, hockey stick)": {
                "controllers": {
                    "Snowman: rim of light — brightness": 0.9,
                    "Snowman: falls asleep after (s left alone)": 3,
                    "Snowman: takes (s) to fall asleep": 3.5,
                    "Snowman asleep: room dims by": 0.6,
                    "Snowman asleep: eyes glow (×)": 1.8,
                    "Snowman asleep: head nods (rad)": 0.22,
                    "Snowman asleep: arms sink (rad)": 1.25,
                    "Snowman asleep: Z's a second": 0.7,
                    "Snowman: rim of light — thinness": 2.55,
                    "Snowman: rim of light — more on his tops": 0.65,
                    "Snowman look: head turn (rad)": 0.6,
                    "Snowman look: head tilt (rad)": 0.22,
                    "Snowman look: speed": 9,
                    "Snowman look: overshoot": 0.35,
                    "Snowman look: looks back after still (s)": 3,
                    "Snowman look: blink every (s)": 4,
                    "Snowman shaken: arms flung": 0.8,
                    "Snowman shaken: arm spring speed": 11,
                    "Snowman shaken: hat pops up": 0.4,
                    "Snowman: hat falls off at this stir (0 = never)": 0.07,
                    "Snowman: rabbit under the hat — size": 1.5,
                    "Snowman: rabbit — first ear springs up after (s)": 0.45,
                    "Snowman: rabbit — second ear after that (s)": 0.22,
                    "Snowman: rabbit — ears springiness": 0.7,
                    "Snowman: rabbit — Santa's line after (s)": 0.9,
                    "Snowman: hockey stick drops before his line ends (s)": 1,
                    "Snowman: hockey stick — left / right (× radius)": 1.15,
                    "Snowman: hockey stick — back / front (× radius)": 0.35,
                    "Snowman: hockey stick — length (× radius)": 1.7,
                    "Snowman: hockey stick — colour": "#525252",
                    "Snowman: hockey stick — tape colour": "#d9d9d9",
                    "Snowman: hockey stick — falls from (× radius)": 2.6,
                    "Snowman: hockey stick — gravity": 6,
                    "Snowman: hockey stick — bounce off the floor": 0.2,
                    "Snowman: hockey stick — bounce off the glass": 0.15,
                    "Snowman: hockey stick — glass grip (friction)": 0.45,
                    "Snowman: hockey stick — floor holds its blade (friction)": 1,
                    "Snowman: hat hops back on after (s calm, 0 = never)": 0,
                    "Snowman shaken: shiver": 1,
                    "Snowman shaken: shiver lasts (s)": 1.6,
                    "Snowman shaken: dizzy after shaking (s)": 2.2,
                    "Snowman shaken: dizzy head roll (rad)": 0.16,
                    "Snowman shaken: dizzy lasts (s)": 2.6
                },
                "folders": {}
            },
            "🎞 Picture (post)": {
                "controllers": {},
                "folders": {
                    "Tone": {
                        "controllers": {
                            "contrast": 1.23,
                            "grain": 0.06,
                            "vignette": 1,
                            "bloom": 0,
                            "grain animation (changes per second)": 0
                        },
                        "folders": {}
                    },
                    "Light and fog": {
                        "controllers": {
                            "backlight in globe": 0.1,
                            "light rays": 0.06,
                            "backdrop fog": 0.3,
                            "lit snow banks": 0.5,
                            "light pool behind globe": 0.25,
                            "backlight behind globe": 0.115
                        },
                        "folders": {}
                    },
                    "Painted look": {
                        "controllers": {
                            "brush strokes (painted look)": 0.34,
                            "brush strokes: whole scene … only darks": 0.52
                        },
                        "folders": {}
                    },
                    "Film dirt": {
                        "controllers": {
                            "dirt: specks and hairs": 0.23,
                            "dirt: smudged tone": 0.06,
                            "dirt: size": 0.3
                        },
                        "folders": {
                            "Méliès: the dirt of a running film": {
                                "controllers": {
                                    "Méliès dirt: specks and hairs": 0.45,
                                    "Méliès dirt: smudged tone": 0.45,
                                    "Méliès dirt: size": 0.73
                                },
                                "folders": {}
                            }
                        }
                    }
                }
            }
        }
    },
    "mood": {
        "top": "#030303",
        "horizon": "#1a1a1a",
        "glow": "#ffffff",
        "glowI": 0.115,
        "bokeh": "#ffffff",
        "bokehI": 0,
        "aurora": 0,
        "key": "#000000",
        "shadow": "#000000",
        "ambTop": "#000000",
        "ambBottom": "#000000",
        "rim": "#000000",
        "snow": "#000000",
        "interior": "#ffffff",
        "bloom": 0,
        "sat": 0,
        "grain": 0.06,
        "vig": 1,
        "env": 0,
        "haze": 0.1,
        "shafts": 0.06,
        "contrast": 1.23,
        "fog": 0.3,
        "bank": 0.5,
        "spot": 0.25,
        "blur": 0,
        "flake": "#e9e9e9"
    }
}
