import type { ComponentProps, ReactElement } from "react";
import {
  IconActivity,
  IconAperture,
  IconBell,
  IconBuildings,
  IconBook,
  IconBox,
  IconChartBar,
  IconChevronRight,
  IconClipboardList,
  IconDatabase,
  IconExternalLink,
  IconFileText,
  IconFlask,
  IconFolder,
  IconGitBranch,
  IconHeartbeat,
  IconHome,
  IconKey,
  IconLayoutGrid,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconNetwork,
  IconPalette,
  IconPigMoney,
  IconPlayerPlay,
  IconRobot,
  IconRoute,
  IconSearch,
  IconServer,
  IconSettings,
  IconShield,
  IconShieldCheck,
  IconTags,
  IconTerminal,
  IconTools,
  IconTrophy,
  IconUser,
  IconUsers,
  IconWallet,
  IconBlocks,
} from "@tabler/icons-react";

type IconProps = { strokeWidth?: number } & Omit<ComponentProps<typeof IconHome>, "stroke">;

const branded = (Icon: typeof IconHome) => {
  const Wrapped = ({ strokeWidth = 1.75, ...props }: IconProps): ReactElement => (
    <Icon stroke={strokeWidth} {...props} />
  );
  Wrapped.displayName = Icon.displayName ?? Icon.name;
  return Wrapped;
};

export const Activity = branded(IconActivity);
export const Aperture = branded(IconAperture);
export const BarChart3 = branded(IconChartBar);
export const Bell = branded(IconBell);
export const Blocks = branded(IconBlocks);
export const BookOpen = branded(IconBook);
export const Boxes = branded(IconBox);
export const Building2 = branded(IconBuildings);
export const Database = branded(IconDatabase);
export const ExternalLink = branded(IconExternalLink);
export const FileText = branded(IconFileText);
export const FlaskConical = branded(IconFlask);
export const Folder = branded(IconFolder);
export const HeartPulse = branded(IconHeartbeat);
export const House = branded(IconHome);
export const KeyRound = branded(IconKey);
export const LayoutGrid = branded(IconLayoutGrid);
export const Network = branded(IconNetwork);
export const Palette = branded(IconPalette);
export const PiggyBank = branded(IconPigMoney);
export const PlayCircle = branded(IconPlayerPlay);
export const Route = branded(IconRoute);
export const ScrollText = branded(IconClipboardList);
export const Search = branded(IconSearch);
export const Server = branded(IconServer);
export const SettingsIcon = branded(IconSettings);
export const Shield = branded(IconShield);
export const ShieldCheck = branded(IconShieldCheck);
export const Tags = branded(IconTags);
export const Terminal = branded(IconTerminal);
export const Trophy = branded(IconTrophy);
export const User = branded(IconUser);
export const Users = branded(IconUsers);
export const Wallet = branded(IconWallet);
export const Bot = branded(IconRobot);
export const Wrench = branded(IconTools);
export const Workflow = branded(IconGitBranch);
export const ChevronRight = branded(IconChevronRight);
export const PanelLeftClose = branded(IconLayoutSidebarLeftCollapse);
export const PanelLeftOpen = branded(IconLayoutSidebarLeftExpand);
