import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VenuesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(communityId?: string): Promise<any[]> {
    return this.prisma.venue.findMany({
      where: communityId ? { communityId } : {},
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string): Promise<any> {
    const venue = await this.prisma.venue.findUnique({
      where: { id },
    });
    if (!venue) {
      throw new NotFoundException(`Venue with ID ${id} not found`);
    }
    return venue;
  }

  async create(data: any): Promise<any> {
    return this.prisma.venue.create({
      data: {
        name: data.name,
        address: data.address,
        price: data.price ?? 0,
        availableTimes: data.availableTimes ? JSON.stringify(data.availableTimes) : JSON.stringify({}),
        photos: data.photos ? JSON.stringify(data.photos) : JSON.stringify([]),
        mapUrl: data.mapUrl,
        capacity: data.capacity,
        hasParking: data.hasParking ?? false,
        communityId: data.communityId,
      },
    });
  }

  async update(id: string, data: any): Promise<any> {
    await this.findOne(id);
    // An explicit null (for example name: null) used to reach the database and fail with a 500.
    // Leaving a field out or sending null both mean "keep the current value".
    const keep = (v: unknown) => (v === null ? undefined : v);
    return this.prisma.venue.update({
      where: { id },
      data: {
        name: keep(data.name),
        address: keep(data.address),
        price: keep(data.price),
        availableTimes: data.availableTimes ? JSON.stringify(data.availableTimes) : undefined,
        photos: data.photos ? JSON.stringify(data.photos) : undefined,
        mapUrl: keep(data.mapUrl),
        capacity: keep(data.capacity),
        hasParking: keep(data.hasParking),
        communityId: keep(data.communityId),
      },
    });
  }

  async remove(id: string): Promise<any> {
    await this.findOne(id);
    return this.prisma.venue.delete({
      where: { id },
    });
  }
}
