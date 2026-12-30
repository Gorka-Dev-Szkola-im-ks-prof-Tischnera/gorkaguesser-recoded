import { getBot } from '@/lib/bots/roster'
import { ggBotAvatar } from '@/lib/ggAssets'

/** What the bot has to say. It stands in the corner over the chat's last lines, never over the middle of the photo: that is what everybody looks at. */
export function BotTauntBubble({ botKey, text }: { botKey: string; text: string }) {
  const bot = getBot(botKey)
  if (!bot) return null
  return (
    <div className="wp8-taunt" role="status">
      <span aria-hidden className="rav" style={{ backgroundImage: `url("${ggBotAvatar(bot.avatar)}")` }} />
      <span className="wp8-say"><small>{bot.name}</small>{text}</span>
    </div>
  )
}
