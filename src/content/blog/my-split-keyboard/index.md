---
title: my split keyboard journey
description: how i ended up with a funky keyboard
date: '2026-12-15'
tags: []
draft: false
image: ./2142f012-a2bc-4405-89da-853dff9e37bd.webp
---
## why did i need a new keyboard
Honestly, looking back, I probably didn't need a new keyboard. However, at the time (summer of 2025), I was willing to try anything to combat some newly developing chronic wrist pain. Since I was in a paid fellowship and I had to interface with my keyboard to write code all day, I thought the best fix was to improve my typing ergonomics! And thus, I went down the rabbit hole of ergonomic custom keyboards 😭.

## testing the waters
Before I fully committed to getting myself a nice keyboard, I wanted to experience how it felt to use one in the first place. I went online and found myself a cheap 46 key `Corne v4` off Aliexpress for arounds $20 bucks. I slapped on some keycaps from an old keyboard I had lying around.


![Image](./e42a7ba5-803d-42e9-bccb-8c5b65512943.webp)



After plugging in the keyboard, I went straight to [monkeytype](https://https://monkeytype.com/) and immediately got a horrible score of 18 WPM. It turns out that ergo keyboards have a little bit of a learning curve as the keys are now `column staggered` as opposed to your usual `row stagger` on a normal keyboard. After a few more horrible attempts on the typing tests, I had suddenly thought of a crazy idea.... 

## a crazy idea
If I am already starting from scratch to relearn where all the keys are on this new split keyboard, I might as well do it properly! There were a few times where I've read online that `QWERTY` was only used as the standard keyboard layout because of early market dominance. Surely there were much more efficient and ergonomic layouts out there now.

:::note
QWERTY was created in the late 1800s. Apparently, by spacing out common letter pairs, it would avoid jamming typewriters. 
:::

So, after some research on some alternative layouts, I ended up looking at these three layout candidates for my new endeavor. 
- **DVORAK (1936)** - created to alternate between hands (and therefore less stress on finger)
- **COLEMAK (2006)** - not too different from QWERTY, mostly targets minimal lateral finger movements. Common keyboard shortcuts are still the same
- **COLEMAK-DH (2014)** - a modified version of COLEMAK that improves placement of the D and H keys.

I ended up choosing the last one, COLEMAK with the DH mod, and went onto [keybr](https://www.keybr.com/) to learn each key of the new layout. It took about 3 days to finish learning all the keys and about 1 month to reach proficiency (which is around 70 WPM to me). Today, I type around 90 WPM on this keyboard, but also consider that I actually use my normal QWERTY keyboard for half the day (at over 100 WPM). That way, I am proficient with both layouts and I can switch between them with little to low effort. 

## there's not enough keys...
After reaching what I deemed as "proficiency" on the COLEMAK-DH keyboard layout on the split keyboard, I swapped over to it as my main keyboard. This is when I realized that I did not have enough physical keys to type everything I needed! The Corne V4 has just 46 keys (for context the average laptop has over 78 keys). So, I did what many owners with small keyboards do: design their keyboard "layers". The way I explained it to my friend is just to imagine your phone keyboard, you can toggle the symbols page and the emojis page. It's just the same thing but on my keyboard, I can swap to a different "layer" and all the keys are mapped to something else. 


:::note
There isn't a standard way to define these layers as many different keyboards differ in physical layouts. Thats why many of these keyboards are programmable, so you can customize it the way it fits your usage and keyboard.
:::

Here's what I came up with:

**Default COLEMAK-DH layer:** (just pressing the keys activates these keys)
![Default Layer](./81fbb1e7-5686-4576-b4df-82907308ed22.webp)
**Number layer:**
![Number layer](./15b2fe96-5d2d-4ca3-9cf9-74bd573be381.webp)
I thought it would be cool to take the numpad from a full sized keyboard and put it into my keyboard. By holding the T key in the default layer with my left hand, I get the numpad on my right hand. Other misc buttons go onto the left side, as it is a bit awkward to press them.

**Symbol layer:** 
![Symbol Layer](./bab8103e-47d2-4bcf-aee2-c5dcac0730ee.webp)
The credit for the symbol layer layout goes to this [blog post](https://getreuer.info/posts/keyboards/symbol-layer/index.html) by Pascal Getreuer. Basically, he tried to balance putting common bigrams together (this helps with learning) and keeping common symbols near the stronger fingers (for example, `&&` is common and since it is repeated, we want that next to the index finger). I tried his layer out and didn't make any major changes. 

However, the way I access this layer has had me labeled as a madman before. By holding any key in the Default layer for more than 180ms, it automatically switches to the symbol. I find it super comfortable, even if it costs me a little bit of time when I am spamming a bunch of symbols. 

## upgrading my keyboard!
After getting used to my starter cheap Corne V4, I wanted something a bit more polished and fancy. But what I wanted the most was probably `wireless connectivity`, as I theorize that putting my keyboard halves far apart may help with my rounded shoulder posture (without wireless, the main benefit comes from the angle of your halves so you don't have to bend your wrists while typing. You cannot move the keyboard halves far apart to combat the rounded shoulders)

![ergonomics](./ae9eb22b-e0dd-43b4-9121-c81df6cb8b1e.webp)

So, I started planning out what parts I needed to build a wireless keyboard. I researched different microcontrollers, LCD screens, soldering kits, and even considered handwiring my own keyboard over buying PCBs. I now realize that when some people say they are into "custom keyboards", it can mean so much more than just switches and keycaps, but also designing custom PCBs and layouts. 

Anyways, after calculating costs, I actually found that just buying a basic kit off of Aliexpress was way cheaper than actually buying the parts and TOOLS to build it myself. I'm not sure where the Aliexpress listing is anymore, but it came with the Corne V3 PCB (hotswappable), two Nordic nRF52840 chip (running the nice!nano v2 bootloader) and Standard SSD1306-style monochrome OLED screens. I then borrowed some Akko Rosewood switches from my girlfriend and 3D printed [keycaps](https://makerworld.com/en/models/2164638-klp-lame-keycaps#profileId-2347093) that were somewhat low-profile and angled so that my fingers naturally curve along the columns. The sound profile is actually really nice and deep. 

## the software
![ergonomics](./2142f012-a2bc-4405-89da-853dff9e37bd.webp)

There are two microcontrollers, one for each half of the keyboard. The left halft acts as the `controller `(combines everything and sends input via Bluetooth to my computer) and the right acts as the `peripheral` and just sends key presses to the other half over BLE. As a result, the right half consumes much less power than the left half. Battery life for the left half is around one week of usage for me and the right half is at least double that. 

The screens uses widgets from this [repo](https://github.com/mctechnology17/zmk-nice-oled) by mctechnology17 and the controllers are running ZMK (as QMK/VIA is not compatible). This is actually a shame as I was pretty comfortable with the web GUIs available with VIAL and VIA compatible keyboards. The best way to interface with keyboard mappings on ZMK is through code. 

Luckily, I was able to spend a night talking to Codex and I spun up a quick web gui for my own personal use case. 

![web gui](./80d92abc-3c3b-4b5e-aca4-8a1d0aa3391f.webp)

It is definitely not as powerful as writing a zmk keymap (for example the web gui ignores configuring how to change between layers), but it allows me to quickly change key mappings, keyboard name, tap/hold delays, and more super quickly. I would definitely recommend you do the same as part of the whole experience of owning a programmable custom keyboard is to constantly tweak and mold it into your preferences. So once you get some of the initial layout and layers done, the tradeoff of control for convenience is well worth it.

## conclusion
Getting a split keyboard, learning a new layout, and "programming" the programmable keyboard was definitely a long experience that helped with my wrist pain. However, I am also convinced that taking adequate breaks from my computer probably would've yielded similar results. My main gripes today is probably just that I haven't spent the time relearning things such as vim keybinds (I'm still too used to a qwerty layout for vim). Uncommon keybinds like `Ctrl + B` for tmux still constantly get me when I'm not paying attention, because I think of them as motions rather than letters on the keyboard. 

