from typing import Final

AI_SECURITYGW_BANNER: Final = """ █████╗ ██╗      ███████╗███████╗ ██████╗██╗   ██╗██████╗ ██╗████████╗██╗   ██╗ ██████╗ ██╗    ██╗
██╔══██╗██║      ██╔════╝██╔════╝██╔════╝██║   ██║██╔══██╗██║╚══██╔══╝╚██╗ ██╔╝██╔════╝ ██║    ██║
███████║██║██████╗███████╗█████╗  ██║     ██║   ██║██████╔╝██║   ██║    ╚████╔╝ ██║  ███╗██║ █╗ ██║
██╔══██║██║      ╚════██║██╔══╝  ██╔══╝  ██║   ██║██╔══██╗██║   ██║     ╚██╔╝  ██║   ██║██║███╗██║
██║  ██║██║      ███████║███████╗╚██████╗╚██████╔╝██║  ██║██║   ██║      ██║   ╚██████╔╝╚███╔███╔╝"""

LITELLM_BANNER: Final = AI_SECURITYGW_BANNER


def show_banner():
    """Display the AI-SecurityGw CLI banner."""
    try:
        import click

        click.echo(f"\n{AI_SECURITYGW_BANNER}\n")
    except ImportError:
        print("\n")  # noqa: T201
