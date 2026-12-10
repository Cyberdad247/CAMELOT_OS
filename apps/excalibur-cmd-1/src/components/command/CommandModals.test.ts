// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BioAuthModal } from './BioAuthModal';
import { CommandVisorModal } from './CommandVisorModal';

describe('Excalibur Command Modals (Track 4)', () => {
  beforeEach(() => {
    vi.stubGlobal('navigator', {
      vibrate: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  describe('CommandVisorModal', () => {
    it('does not render when closed', () => {
      render(
        React.createElement(CommandVisorModal, {
          isOpen: false,
          onClose: vi.fn(),
          onSelectCartridge: vi.fn(),
        }),
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('renders when open with accessible dialog and listbox semantics', () => {
      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose: vi.fn(),
          onSelectCartridge: vi.fn(),
        }),
      );

      const dialog = screen.getByRole('dialog', { name: 'Sovereign Command Visor' });
      expect(dialog).toBeInTheDocument();
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveClass('glass-panel-visor');

      expect(screen.getByRole('listbox')).toBeInTheDocument();
      const options = screen.getAllByRole('option');
      expect(options.length).toBe(20); // 8 cartridges + 6 knights + 6 runes
    });

    it('filters Knights, Cartridges, and Runes via search input', () => {
      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose: vi.fn(),
          onSelectCartridge: vi.fn(),
        }),
      );

      const input = screen.getByLabelText('Search Sovereign Command Visor');

      // Filter Knight
      fireEvent.change(input, { target: { value: 'Omega_Helios' } });
      expect(screen.getByRole('option', { name: /Omega_Helios/i })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /KBA Executive/i })).not.toBeInTheDocument();

      // Filter Cartridge
      fireEvent.change(input, { target: { value: 'vps-bifrost-hub' } });
      expect(screen.getByRole('option', { name: /VPS Bifrost Hub/i })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: /Omega_Helios/i })).not.toBeInTheDocument();

      // Filter Rune
      fireEvent.change(input, { target: { value: '//FORGE' } });
      expect(screen.getByRole('option', { name: /\/\/FORGE/i })).toBeInTheDocument();
    });

    it('selects a cartridge via click and closes the modal', () => {
      const onClose = vi.fn();
      const onSelectCartridge = vi.fn();

      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose,
          onSelectCartridge,
        }),
      );

      const option = screen.getByRole('option', { name: /KBA Executive/i });
      fireEvent.click(option);

      expect(onSelectCartridge).toHaveBeenCalledWith('kba-executive');
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(navigator.vibrate).toHaveBeenCalledWith(14); // tap haptic
    });

    it('navigates with ArrowDown and selects cartridge via Enter', () => {
      const onClose = vi.fn();
      const onSelectCartridge = vi.fn();

      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose,
          onSelectCartridge,
        }),
      );

      const input = screen.getByLabelText('Search Sovereign Command Visor');
      // Index 0 is ecosystem-pwa; ArrowDown moves to index 1 (excalibur-ecc)
      fireEvent.keyDown(input, { key: 'ArrowDown' });
      expect(navigator.vibrate).toHaveBeenCalledWith(8); // tick haptic

      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onSelectCartridge).toHaveBeenCalledWith('excalibur-ecc');
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(navigator.vibrate).toHaveBeenCalledWith(14); // tap haptic
    });

    it('invokes onExecuteRune when selecting a rune', () => {
      const onClose = vi.fn();
      const onExecuteRune = vi.fn();

      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose,
          onSelectCartridge: vi.fn(),
          onExecuteRune,
        }),
      );

      const input = screen.getByLabelText('Search Sovereign Command Visor');
      fireEvent.change(input, { target: { value: '//SCAN' } });
      fireEvent.keyDown(input, { key: 'Enter' });

      expect(onExecuteRune).toHaveBeenCalledWith('//SCAN');
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes on Escape key', () => {
      const onClose = vi.fn();

      render(
        React.createElement(CommandVisorModal, {
          isOpen: true,
          onClose,
          onSelectCartridge: vi.fn(),
        }),
      );

      const input = screen.getByLabelText('Search Sovereign Command Visor');
      fireEvent.keyDown(input, { key: 'Escape' });

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('BioAuthModal', () => {
    it('does not render when closed', () => {
      render(
        React.createElement(BioAuthModal, {
          isOpen: false,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose: vi.fn(),
          onVerifySuccess: vi.fn(),
        }),
      );

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('renders operator and lease metadata with dialog accessibility attributes', () => {
      render(
        React.createElement(BioAuthModal, {
          isOpen: true,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose: vi.fn(),
          onVerifySuccess: vi.fn(),
        }),
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toBeInTheDocument();
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveClass('glass-panel-visor');
      expect(screen.getByText('Commander Arthur')).toBeInTheDocument();
      expect(screen.getByText('LEASE-9001')).toBeInTheDocument();
    });

    it('triggers onVerifySuccess("biometric") and success haptic on biometric button click', () => {
      const onVerifySuccess = vi.fn();

      render(
        React.createElement(BioAuthModal, {
          isOpen: true,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose: vi.fn(),
          onVerifySuccess,
        }),
      );

      const bioButton = screen.getByRole('button', { name: /Verify Biometric Passkey/i });
      fireEvent.click(bioButton);

      expect(onVerifySuccess).toHaveBeenCalledWith('biometric');
      expect(navigator.vibrate).toHaveBeenCalledWith([12, 25, 20]); // success haptic
    });

    it('shows role="alert" error and triggers error haptic when keypass is shorter than 6 chars', () => {
      const onVerifySuccess = vi.fn();

      render(
        React.createElement(BioAuthModal, {
          isOpen: true,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose: vi.fn(),
          onVerifySuccess,
        }),
      );

      const input = screen.getByLabelText(/Sovereign Keypass/i);
      fireEvent.change(input, { target: { value: '12345' } });

      const submitBtn = screen.getByRole('button', { name: /Authenticate with Keypass/i });
      fireEvent.click(submitBtn);

      const alert = screen.getByRole('alert');
      expect(alert).toBeInTheDocument();
      expect(alert).toHaveTextContent(/at least 6 characters/i);
      expect(onVerifySuccess).not.toHaveBeenCalled();
      expect(navigator.vibrate).toHaveBeenCalledWith([50, 40, 50, 40, 60]); // error haptic
    });

    it('triggers onVerifySuccess("keypass") and success haptic for valid keypass', () => {
      const onVerifySuccess = vi.fn();

      render(
        React.createElement(BioAuthModal, {
          isOpen: true,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose: vi.fn(),
          onVerifySuccess,
        }),
      );

      const input = screen.getByLabelText(/Sovereign Keypass/i);
      fireEvent.change(input, { target: { value: 'EXCALIBUR-42' } });

      const submitBtn = screen.getByRole('button', { name: /Authenticate with Keypass/i });
      fireEvent.click(submitBtn);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(onVerifySuccess).toHaveBeenCalledWith('keypass');
      expect(navigator.vibrate).toHaveBeenCalledWith([12, 25, 20]); // success haptic
    });

    it('closes on Escape key', () => {
      const onClose = vi.fn();

      render(
        React.createElement(BioAuthModal, {
          isOpen: true,
          operator: 'Commander Arthur',
          leaseId: 'LEASE-9001',
          onClose,
          onVerifySuccess: vi.fn(),
        }),
      );

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
