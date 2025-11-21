/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from 'vs/base/common/lifecycle';
import { Emitter, Event } from 'vs/base/common/event';
import { ICloudAgentService, ICloudAgentMessage, ICloudAgentConnection } from 'vs/platform/cloudAgent/common/cloudAgent';
import { io, Socket } from 'socket.io-client';
import { ILogService } from 'vs/platform/log/common/log';

export class CloudAgentService extends Disposable implements ICloudAgentService {
	declare readonly _serviceBrand: undefined;

	private socket: Socket | null = null;
	private connectionStatus: ICloudAgentConnection = { status: 'disconnected' };

	private readonly _onDidConnect = this._register(new Emitter<void>());
	readonly onDidConnect = this._onDidConnect.event;

	private readonly _onDidDisconnect = this._register(new Emitter<void>());
	readonly onDidDisconnect = this._onDidDisconnect.event;

	private readonly _onDidReceiveMessage = this._register(new Emitter<ICloudAgentMessage>());
	readonly onDidReceiveMessage = this._onDidReceiveMessage.event;

	private readonly _onDidChangeStatus = this._register(new Emitter<ICloudAgentConnection>());
	readonly onDidChangeStatus = this._onDidChangeStatus.event;

	constructor(
		@ILogService private readonly logService: ILogService
	) {
		super();
	}

	async connect(url: string): Promise<void> {
		if (this.socket?.connected) {
			this.logService.info('[CloudAgent] Already connected');
			return;
		}

		this.updateStatus({ status: 'connecting', url });
		this.logService.info('[CloudAgent] Connecting to:', url);

		try {
			this.socket = io(url, {
				transports: ['websocket', 'polling'],
				reconnection: true,
				reconnectionDelay: 1000,
				reconnectionDelayMax: 5000,
				reconnectionAttempts: 5,
				timeout: 20000,
			});

			this.setupSocketHandlers();

			// Wait for connection
			await new Promise<void>((resolve, reject) => {
				const timeout = setTimeout(() => {
					reject(new Error('Connection timeout'));
				}, 20000);

				this.socket!.once('connect', () => {
					clearTimeout(timeout);
					resolve();
				});

				this.socket!.once('connect_error', (error) => {
					clearTimeout(timeout);
					reject(error);
				});
			});

		} catch (error) {
			this.logService.error('[CloudAgent] Connection failed:', error);
			this.updateStatus({
				status: 'error',
				url,
				error: error instanceof Error ? error.message : 'Connection failed'
			});
			throw error;
		}
	}

	private setupSocketHandlers(): void {
		if (!this.socket) {
			return;
		}

		this.socket.on('connect', () => {
			this.logService.info('[CloudAgent] Connected');
			this.updateStatus({ status: 'connected', url: this.socket!.io.uri });
			this._onDidConnect.fire();
		});

		this.socket.on('disconnect', (reason) => {
			this.logService.info('[CloudAgent] Disconnected:', reason);
			this.updateStatus({ status: 'disconnected' });
			this._onDidDisconnect.fire();
		});

		this.socket.on('connect_error', (error) => {
			this.logService.error('[CloudAgent] Connection error:', error);
			this.updateStatus({
				status: 'error',
				error: error.message
			});
		});

		// Handle incoming messages
		this.socket.on('message', (data: any) => {
			this.logService.debug('[CloudAgent] Received message:', data);
			const message: ICloudAgentMessage = {
				type: data.type || 'response',
				data: data.data || data,
				timestamp: data.timestamp || Date.now(),
				id: data.id
			};
			this._onDidReceiveMessage.fire(message);
		});

		// Handle agent responses
		this.socket.on('agent:response', (data: any) => {
			this.logService.debug('[CloudAgent] Agent response:', data);
			this._onDidReceiveMessage.fire({
				type: 'response',
				data,
				timestamp: Date.now()
			});
		});

		// Handle agent errors
		this.socket.on('agent:error', (error: any) => {
			this.logService.error('[CloudAgent] Agent error:', error);
			this._onDidReceiveMessage.fire({
				type: 'error',
				data: error,
				timestamp: Date.now()
			});
		});

		// Handle status updates
		this.socket.on('agent:status', (status: any) => {
			this.logService.debug('[CloudAgent] Agent status:', status);
			this._onDidReceiveMessage.fire({
				type: 'status',
				data: status,
				timestamp: Date.now()
			});
		});
	}

	disconnect(): void {
		if (this.socket) {
			this.logService.info('[CloudAgent] Disconnecting');
			this.socket.disconnect();
			this.socket = null;
			this.updateStatus({ status: 'disconnected' });
		}
	}

	send(message: ICloudAgentMessage): void {
		if (!this.socket?.connected) {
			this.logService.warn('[CloudAgent] Cannot send message - not connected');
			return;
		}

		this.logService.debug('[CloudAgent] Sending message:', message);
		this.socket.emit('message', message);
	}

	getConnectionStatus(): ICloudAgentConnection {
		return this.connectionStatus;
	}

	private updateStatus(status: ICloudAgentConnection): void {
		this.connectionStatus = status;
		this._onDidChangeStatus.fire(status);
	}

	override dispose(): void {
		this.disconnect();
		super.dispose();
	}
}
