const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require("discord.js");
const config = require("../config");

const VERIFY_BUTTON_ID = "verify:go";

// Tampilan panel verifikasi. iconURL = foto server/bot di pojok kanan atas.
function buildVerifyPanel(iconURL) {
  const v = config.verify;
  const container = new ContainerBuilder().setAccentColor(0x2ecc71);

  if (v.bannerUrl) {
    container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(v.bannerUrl)));
  }

  const header = new TextDisplayBuilder().setContent(`# ${v.title}`);
  if (iconURL) {
    container.addSectionComponents(
      new SectionBuilder().addTextDisplayComponents(header).setThumbnailAccessory(new ThumbnailBuilder().setURL(iconURL))
    );
  } else {
    container.addTextDisplayComponents(header);
  }

  container
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(v.description))
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(VERIFY_BUTTON_ID).setLabel(v.buttonLabel).setEmoji("✅").setStyle(ButtonStyle.Success)
      )
    )
    .addTextDisplayComponents(new TextDisplayBuilder().setContent("-# Tekan sekali saja, role langsung diberikan."));

  return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

module.exports = { buildVerifyPanel, VERIFY_BUTTON_ID };
