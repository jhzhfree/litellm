import type { ComponentProps, ReactElement } from "react";
import {
  IconActivity,
  IconApertureFilled,
  IconBellFilled,
  IconBuildings,
  IconBookFilled,
  IconBoxFilled,
  IconChartBar,
  IconChevronRightFilled,
  IconClipboardListFilled,
  IconDatabaseFilled,
  IconExternalLinkFilled,
  IconFileTextFilled,
  IconFlaskFilled,
  IconFolderFilled,
  IconGitBranch,
  IconHeartbeat,
  IconHomeFilled,
  IconKeyFilled,
  IconLayoutDashboardFilled,
  IconLayoutGridFilled,
  IconLayoutSidebarLeftCollapseFilled,
  IconLayoutSidebarLeftExpandFilled,
  IconNetwork,
  IconPaletteFilled,
  IconPigMoney,
  IconPlayerPlayFilled,
  IconRobot,
  IconRoute,
  IconSearchFilled,
  IconServerFilled,
  IconSettingsFilled,
  IconShieldFilled,
  IconShieldCheckFilled,
  IconTagsFilled,
  IconTerminal,
  IconTools,
  IconTrophyFilled,
  IconUserFilled,
  IconUsers,
  IconWallet,
  IconBlocks,
} from "@tabler/icons-react";

type TablerIcon = typeof IconHomeFilled;
type IconProps = Omit<ComponentProps<TablerIcon>, "stroke">;

const filled = (Icon: TablerIcon) => {
  const Wrapped = (props: IconProps): ReactElement => <Icon {...props} />;
  Wrapped.displayName = Icon.displayName ?? Icon.name;
  return Wrapped;
};

const solid = (Icon: typeof IconActivity) => {
  const Wrapped = ({ strokeWidth = 1.75, ...props }: IconProps): ReactElement => (
    <Icon fill="currentColor" strokeWidth={strokeWidth} {...props} />
  );
  Wrapped.displayName = Icon.displayName ?? Icon.name;
  return Wrapped;
};

export const Activity = solid(IconActivity);
export const Aperture = filled(IconApertureFilled);
export const BarChart3 = solid(IconChartBar);
export const Bell = filled(IconBellFilled);
export const Blocks = solid(IconBlocks);
export const BookOpen = filled(IconBookFilled);
export const Boxes = filled(IconBoxFilled);
export const Building2 = solid(IconBuildings);
export const Database = filled(IconDatabaseFilled);
export const ExternalLink = filled(IconExternalLinkFilled);
export const FileText = filled(IconFileTextFilled);
export const FlaskConical = filled(IconFlaskFilled);
export const Folder = filled(IconFolderFilled);
export const HeartPulse = solid(IconHeartbeat);
export const House = filled(IconHomeFilled);
export const KeyRound = filled(IconKeyFilled);
export const Dashboard = filled(IconLayoutDashboardFilled);
export const LayoutGrid = filled(IconLayoutGridFilled);
export const Network = solid(IconNetwork);
export const Palette = filled(IconPaletteFilled);
export const PiggyBank = solid(IconPigMoney);
export const PlayCircle = filled(IconPlayerPlayFilled);
export const Route = solid(IconRoute);
export const ScrollText = filled(IconClipboardListFilled);
export const Search = filled(IconSearchFilled);
export const Server = filled(IconServerFilled);
export const SettingsIcon = filled(IconSettingsFilled);
export const Shield = filled(IconShieldFilled);
export const ShieldCheck = filled(IconShieldCheckFilled);
export const Tags = filled(IconTagsFilled);
export const Terminal = solid(IconTerminal);
export const Trophy = filled(IconTrophyFilled);
export const User = filled(IconUserFilled);
export const Users = solid(IconUsers);
export const Wallet = solid(IconWallet);
export const Bot = solid(IconRobot);
export const Wrench = solid(IconTools);
export const Workflow = solid(IconGitBranch);
export const ChevronRight = filled(IconChevronRightFilled);
export const PanelLeftClose = filled(IconLayoutSidebarLeftCollapseFilled);
export const PanelLeftOpen = filled(IconLayoutSidebarLeftExpandFilled);
