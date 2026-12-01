import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { ChatService } from './chat.service';
import { AuthGuard } from '../common/guards/auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SendMessageDto } from './dto/send-message.dto';
import { EditMessageDto } from './dto/edit-message.dto';

@ApiTags('chat')
@Controller('chat')
@UseGuards(AuthGuard)
@ApiBearerAuth()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations/direct/:targetUserId')
  @ApiOperation({ summary: 'Get or start a direct message conversation with a player' })
  @HttpCode(HttpStatus.OK)
  async getOrCreateDirect(
    @CurrentUser() user: User,
    @Param('targetUserId') targetUserId: string,
  ) {
    const result = await this.chatService.getOrCreateDirectConversation(user.id, targetUserId);
    return {
      success: true,
      data: result,
    };
  }

  @Get('conversations')
  @ApiOperation({ summary: 'Get all conversations for the current user' })
  @HttpCode(HttpStatus.OK)
  async getUserConversations(@CurrentUser() user: User) {
    const data = await this.chatService.getUserConversations(user.id);
    return {
      success: true,
      data,
    };
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get total unread messages count for current user' })
  @HttpCode(HttpStatus.OK)
  async getUnreadCount(@CurrentUser() user: User) {
    const data = await this.chatService.getTotalUnreadCount(user.id);
    return {
      success: true,
      data,
    };
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get messages for a specific conversation' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @HttpCode(HttpStatus.OK)
  async getConversationMessages(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pageNum = page ? parseInt(page, 10) : 1;
    const limitNum = limit ? parseInt(limit, 10) : 50;
    const data = await this.chatService.getConversationMessages(user.id, id, pageNum, limitNum);
    return {
      success: true,
      data,
    };
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Send a message in a conversation' })
  @HttpCode(HttpStatus.CREATED)
  async sendMessage(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    const message = await this.chatService.sendMessage(user.id, id, dto);
    return {
      success: true,
      data: message,
    };
  }

  @Patch('messages/:id')
  @ApiOperation({ summary: 'Edit a message sent by the user' })
  @HttpCode(HttpStatus.OK)
  async editMessage(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: EditMessageDto,
  ) {
    const message = await this.chatService.editMessage(user.id, id, dto.content);
    return {
      success: true,
      data: message,
    };
  }

  @Delete('messages/:id')
  @ApiOperation({ summary: 'Delete or unsend a message' })
  @HttpCode(HttpStatus.OK)
  async deleteMessage(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const result = await this.chatService.deleteMessage(user.id, id);
    return {
      success: true,
      data: result,
    };
  }

  @Delete('conversations/:id')
  @ApiOperation({ summary: 'Delete a conversation / clear messages' })
  @HttpCode(HttpStatus.OK)
  async deleteConversation(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const result = await this.chatService.deleteConversation(user.id, id);
    return {
      success: true,
      data: result,
    };
  }

  @Post('conversations/:id/leave')
  @ApiOperation({ summary: 'Leave a club group chat' })
  @HttpCode(HttpStatus.OK)
  async leaveGroupChat(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const result = await this.chatService.leaveGroupChat(user.id, id);
    return {
      success: true,
      data: result,
    };
  }

  @Patch('conversations/:id/read')
  @ApiOperation({ summary: 'Mark conversation messages as read' })
  @HttpCode(HttpStatus.OK)
  async markAsRead(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ) {
    const result = await this.chatService.markAsRead(user.id, id);
    return result;
  }
}

