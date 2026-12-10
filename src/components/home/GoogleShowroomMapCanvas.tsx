import React from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { siteConfig } from '../../config/site.config';

interface GoogleShowroomMapCanvasProps {
  apiKey: string;
}

export default function GoogleShowroomMapCanvas({ apiKey }: GoogleShowroomMapCanvasProps) {
  return (
    <APIProvider apiKey={apiKey} language="en" region="KE" libraries={['marker']}>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={siteConfig.coordinates}
        defaultZoom={14}
        gestureHandling="cooperative"
        mapTypeControl={false}
        streetViewControl={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className="w-full h-full"
      >
        <AdvancedMarker
          position={siteConfig.coordinates}
          title={`${siteConfig.name} — ${siteConfig.address}`}
        >
          <Pin background="#D62828" borderColor="#0E1116" glyphColor="#FFFFFF" />
        </AdvancedMarker>
      </GoogleMap>
    </APIProvider>
  );
}
