import { Module } from '../lib/plugins.js'

Module({
  command: 'fb',
  package: 'downloader',
  description: 'Download Facebook videos'
})(async (message, match) => {

  if (!match) {
    return message.send('*ᴘʀᴏᴠɪᴅᴇ ᴀ ꜰᴀᴄᴇʙᴏᴏᴋ `ᴜʀʟ`*')
  }

  if (
    !match.includes('facebook.com') &&
    !match.includes('fb.watch')
  ) {
    return message.send('*ɪɴᴠᴀʟɪᴅ ꜰᴀᴄᴇʙᴏᴏᴋ `ᴜʀʟ`*')
  }

  try {

    // Download Start Reaction
    await message.react("⬇️")

    const SABIR7718 = `https://social-media-downloader-api-s7.onrender.com/sylove?url=${encodeURIComponent(match)}`

    const S7HaTeSY = await fetch(SABIR7718)
    const HaTe = await S7HaTeSY.json()

    console.log(HaTe)

    if (!HaTe || !HaTe.video_url) {
      await message.react("❌")
      return message.send('*ɴᴏ ᴅᴏᴡɴʟᴏᴀᴅᴀʙʟᴇ ᴠɪᴅᴇᴏ `ꜰᴏᴜɴᴅ`*')
    }

    await message.send({
      video: {
        url: HaTe.video_url
      },
      caption: '> 乙- 𝓡𝐎᙭ςㄚ в𝐀𝓑ㄚ 𝓑𝐎т'
    })

    // Download Complete Reaction
    await message.react("✅")

  } catch (SYHaTe) {

    console.error(SYHaTe)

    await message.react("❌")
    return message.send('*ᴅᴏᴡɴʟᴏᴀᴅ `ꜰᴀɪʟᴇᴅ`*')
  }
})